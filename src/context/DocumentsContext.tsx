import * as DocumentPicker from "expo-document-picker";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  StyleSheet,
  View,
} from "react-native";

import {
  deleteDocumentFiles,
  deleteMarkdown,
  deleteSourcePdf,
  getDocumentStorageBytes,
  hasSourcePdf,
  copyPdfToDocument,
  isReadablePdf,
  readSourcePdfBase64,
  writeAndConfirmMarkdown,
} from "@/documents/files";
import {
  loadDocuments,
  saveDocuments,
  sortDocuments,
} from "@/documents/store";
import type { StoredDocument } from "@/documents/types";
import { ExtractionWebView } from "@/extraction/ExtractionWebView";
import type { ExtractionWebViewHandle } from "@/extraction/ExtractionWebView";
import {
  chooseDocumentTitle,
  convertExtractionToMarkdown,
  countMarkdownWords,
} from "@/extraction/markdown";
import type {
  ExtractionProgress,
  ExtractionResult,
} from "@/extraction/types";
import { colors } from "@/theme";

export type ActiveExtraction = {
  documentId: string;
  title: string;
  fileName: string;
  message: string;
  page: number;
  totalPages: number;
  percent: number;
  startedAt: number;
};

export type ImportResult = "started" | "cancelled";

type DocumentsContextValue = {
  documents: StoredDocument[];
  activeJob: ActiveExtraction | null;
  isImporting: boolean;
  storageSizes: Record<string, number>;
  totalStorageBytes: number;
  importPdf: () => Promise<ImportResult>;
  retryDocument: (documentId: string) => Promise<void>;
  deleteDocument: (documentId: string) => Promise<void>;
  openDocument: (documentId: string) => Promise<void>;
};

const DocumentsContext = createContext<DocumentsContextValue | null>(null);

function createDocumentId() {
  return `doc_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function closeKeyboardBeforeNativePicker() {
  if (Platform.OS !== "android" || !Keyboard.isVisible()) {
    return;
  }

  Keyboard.dismiss();
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 350);
  });
}

export function DocumentsProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeJob, setActiveJob] = useState<ActiveExtraction | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [storageSizes, setStorageSizes] = useState<Record<string, number>>({});
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const [extractionMounted, setExtractionMounted] = useState(false);

  const documentsRef = useRef<StoredDocument[]>([]);
  const activeJobRef = useRef<ActiveExtraction | null>(null);
  const importingRef = useRef(false);
  const extractionRef = useRef<ExtractionWebViewHandle>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const persistDocuments = useCallback((next: StoredDocument[]) => {
    const snapshot = next;
    const task = writeQueueRef.current
      .catch(() => undefined)
      .then(() => saveDocuments(snapshot));

    writeQueueRef.current = task.catch(() => undefined);
    return task;
  }, []);

  const commitDocuments = useCallback(
    (next: StoredDocument[]) => {
      const sorted = sortDocuments(next);
      documentsRef.current = sorted;
      setDocuments(sorted);
      return persistDocuments(sorted);
    },
    [persistDocuments],
  );

  const refreshStorage = useCallback((list: StoredDocument[]) => {
    const sizes: Record<string, number> = {};
    let total = 0;

    for (const document of list) {
      const size = getDocumentStorageBytes(document.id);
      sizes[document.id] = size;
      total += size;
    }

    setStorageSizes(sizes);
    setTotalStorageBytes(total);
  }, []);

  useEffect(() => {
    let active = true;

    async function hydrateDocuments() {
      let stored = await loadDocuments();
      let changed = false;
      stored = stored.map((document) => {
        if (document.status === "extracting") {
          changed = true;
          return {
            ...document,
            status: "extraction_failed",
            errorMessage:
              "Extraction stopped before it finished. The saved PDF is on this phone. Retry to finish.",
            updatedAt: Date.now(),
          };
        }

        if (document.status === "markdown_ready" && hasSourcePdf(document.id)) {
          try {
            deleteSourcePdf(document.id);
          } catch {
            // A leftover PDF only adds to the storage display.
          }
        }

        return document;
      });

      const sorted = sortDocuments(stored);

      if (!active) {
        return;
      }

      documentsRef.current = sorted;
      setDocuments(sorted);
      refreshStorage(sorted);

      if (changed) {
        try {
          await persistDocuments(sorted);
        } catch {
          // Keep the in-memory recovery state.
        }
      }

      if (active) {
        setHydrated(true);
      }
    }

    void hydrateDocuments().catch(() => {
      if (active) {
        setHydrated(true);
      }
    });

    return () => {
      active = false;
    };
  }, [persistDocuments, refreshStorage]);

  const updateJobProgress = useCallback(
    (documentId: string, progress: ExtractionProgress) => {
      const current = activeJobRef.current;

      if (!current || current.documentId !== documentId) {
        return;
      }

      const next: ActiveExtraction = {
        ...current,
        page: progress.page,
        totalPages: progress.totalPages,
        message: progress.message,
        percent: progress.percent,
      };

      activeJobRef.current = next;
      setActiveJob(next);
    },
    [],
  );

  const clearActiveJob = useCallback(() => {
    activeJobRef.current = null;
    setActiveJob(null);
  }, []);

  const waitForExtractionWebView = useCallback(async () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (extractionRef.current) {
        return extractionRef.current;
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 50);
      });
    }

    throw new Error(
      "The extraction tool is not ready. Close and reopen the app, then try again.",
    );
  }, []);

  const markExtractionFailed = useCallback(
    async (documentId: string, message: string) => {
      try {
        deleteMarkdown(documentId);
      } catch {
        // Keep the source PDF even if cleanup fails.
      }

      const current = documentsRef.current;

      if (!current.some((document) => document.id === documentId)) {
        return;
      }

      const next = current.map((document) =>
        document.id === documentId
          ? {
              ...document,
              status: "extraction_failed" as const,
              errorMessage: message,
              updatedAt: Date.now(),
            }
          : document,
      );

      try {
        await commitDocuments(next);
      } catch {
        // The in-memory library still shows the failure.
      }
    },
    [commitDocuments],
  );

  const startExtraction = useCallback(
    async (document: StoredDocument) => {
      const job: ActiveExtraction = {
        documentId: document.id,
        title: document.title,
        fileName: document.fileName,
        message: "Opening PDF",
        page: 0,
        totalPages: 0,
        percent: 0,
        startedAt: Date.now(),
      };

      activeJobRef.current = job;
      setActiveJob(job);
      setExtractionMounted(true);

      let result: ExtractionResult;
      let markdown: string;
      let title: string;
      let markdownBytes: number;

      try {
        const base64 = await readSourcePdfBase64(document.id);

        const extraction = await waitForExtractionWebView();
        result = await extraction.extract(
          {
            requestId: document.id,
            base64,
            fileName: document.fileName,
          },
          (progress) => updateJobProgress(document.id, progress),
        );
        markdown = convertExtractionToMarkdown(result);

        if (!markdown.trim()) {
          throw new Error(
            "Dialogos found no readable text in this PDF. The PDF is kept on the phone.",
          );
        }

        title = chooseDocumentTitle(result.metadataTitle, document.fileName);
        updateJobProgress(document.id, {
          page: result.pageCount,
          totalPages: result.pageCount,
          message: "Saving Markdown",
          percent: 99,
        });
        markdownBytes = await writeAndConfirmMarkdown(document.id, markdown);
      } catch (error) {
        const message = errorMessage(
          error,
          "Extraction failed. The PDF is kept on the phone so you can retry.",
        );

        await markExtractionFailed(document.id, message);
        clearActiveJob();
        setExtractionMounted(false);
        refreshStorage(documentsRef.current);
        return;
      }

      const wordCount = countMarkdownWords(markdown);

      try {
        const current = documentsRef.current;

        if (current.some((item) => item.id === document.id)) {
          const next = current.map((item) =>
            item.id === document.id
              ? {
                  ...item,
                  title,
                  status: "markdown_ready" as const,
                  updatedAt: Date.now(),
                  pageCount: result.pageCount,
                  wordCount,
                  ocrPageCount: result.ocrPageCount,
                  markdownBytes,
                  errorMessage: null,
                }
              : item,
          );

          await commitDocuments(next);
        }
      } catch {
        // The Markdown is saved. The in-memory library still marks it ready.
      }

      try {
        deleteSourcePdf(document.id);
      } catch {
        // A leftover PDF only adds to the storage display.
      }

      clearActiveJob();
      setExtractionMounted(false);
      refreshStorage(documentsRef.current);
    },
    [
      clearActiveJob,
      commitDocuments,
      markExtractionFailed,
      refreshStorage,
      updateJobProgress,
      waitForExtractionWebView,
    ],
  );

  const importPdf = useCallback(async (): Promise<ImportResult> => {
    if (activeJobRef.current) {
      throw new Error(
        "Dialogos is already extracting a document. Wait for it to finish.",
      );
    }

    if (importingRef.current) {
      return "cancelled";
    }

    importingRef.current = true;
    setIsImporting(true);
    let createdDocumentId: string | null = null;

    try {
      await closeKeyboardBeforeNativePicker();

      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        // On Android, Expo Go scopes file access to the app sandbox. A picker
        // cache copy sits outside that scope, so copy from the content URI.
        copyToCacheDirectory: Platform.OS !== "android",
        multiple: false,
      });

      if (pickerResult.canceled) {
        return "cancelled";
      }

      if (activeJobRef.current) {
        throw new Error(
          "Dialogos is already extracting a document. Wait for it to finish.",
        );
      }

      const asset = pickerResult.assets?.[0];

      if (!asset) {
        throw new Error("No PDF was selected.");
      }

      const fileName = asset.name?.trim() || "Document.pdf";
      const looksLikePdf =
        fileName.toLowerCase().endsWith(".pdf") ||
        asset.mimeType === "application/pdf";

      if (!looksLikePdf) {
        throw new Error(
          "Select a PDF file. Dialogos imports PDF documents only.",
        );
      }

      const documentId = createDocumentId();
      createdDocumentId = documentId;
      await copyPdfToDocument(documentId, asset.uri);

      if (!isReadablePdf(documentId)) {
        throw new Error(
          "Dialogos cannot read this file. Select a valid PDF.",
        );
      }

      const now = Date.now();
      const document: StoredDocument = {
        id: documentId,
        title: chooseDocumentTitle(null, fileName),
        fileName,
        status: "extracting",
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: null,
        pageCount: null,
        wordCount: null,
        ocrPageCount: null,
        markdownBytes: 0,
        errorMessage: null,
      };

      await commitDocuments([document, ...documentsRef.current]);
      refreshStorage(documentsRef.current);
      createdDocumentId = null;
      void startExtraction(document);
      return "started";
    } catch (error) {
      if (createdDocumentId) {
        try {
          deleteDocumentFiles(createdDocumentId);
        } catch {
          // Ignore cleanup errors for an invalid import.
        }

        const remaining = documentsRef.current.filter(
          (document) => document.id !== createdDocumentId,
        );
        documentsRef.current = remaining;
        setDocuments(remaining);
        refreshStorage(remaining);
      }

      throw error instanceof Error
        ? error
        : new Error("Dialogos could not import the PDF. Try again.");
    } finally {
      importingRef.current = false;
      setIsImporting(false);
    }
  }, [commitDocuments, refreshStorage, startExtraction]);

  const retryDocument = useCallback(
    async (documentId: string) => {
      if (activeJobRef.current) {
        throw new Error(
          "Dialogos is already extracting a document. Wait for it to finish.",
        );
      }

      const target = documentsRef.current.find(
        (document) => document.id === documentId,
      );

      if (!target) {
        throw new Error("This document is no longer in the library.");
      }

      if (target.status === "markdown_ready") {
        return;
      }

      if (!hasSourcePdf(documentId)) {
        const message =
          "The saved PDF is missing. Delete this document and import it again.";

        if (target.errorMessage !== message) {
          const next = documentsRef.current.map((document) =>
            document.id === documentId
              ? {
                  ...document,
                  status: "extraction_failed" as const,
                  errorMessage: message,
                }
              : document,
          );
          try {
            await commitDocuments(next);
          } catch {
            // The retry error is shown to the user.
          }
        }

        throw new Error(message);
      }

      const next = documentsRef.current.map((document) =>
        document.id === documentId
          ? {
              ...document,
              status: "extracting" as const,
              errorMessage: null,
              updatedAt: Date.now(),
            }
          : document,
      );

      await commitDocuments(next);

      const updated = documentsRef.current.find(
        (document) => document.id === documentId,
      );

      if (updated) {
        void startExtraction(updated);
      }
    },
    [commitDocuments, startExtraction],
  );

  const deleteDocument = useCallback(
    async (documentId: string) => {
      if (activeJobRef.current?.documentId === documentId) {
        throw new Error(
          "Wait for extraction to finish before deleting this document.",
        );
      }

      if (!documentsRef.current.some((document) => document.id === documentId)) {
        return;
      }

      try {
        deleteDocumentFiles(documentId);
      } catch {
        throw new Error(
          "Dialogos could not delete the document files. Try again.",
        );
      }

      const next = documentsRef.current.filter(
        (document) => document.id !== documentId,
      );
      await commitDocuments(next);
      refreshStorage(documentsRef.current);
    },
    [commitDocuments, refreshStorage],
  );

  const openDocument = useCallback(
    async (documentId: string) => {
      const target = documentsRef.current.find(
        (document) => document.id === documentId,
      );

      if (!target || target.status !== "markdown_ready") {
        return;
      }

      const next = documentsRef.current.map((document) =>
        document.id === documentId
          ? { ...document, lastOpenedAt: Date.now() }
          : document,
      );

      try {
        await commitDocuments(next);
      } catch {
        // Opening the document still works with the in-memory order.
      }
    },
    [commitDocuments],
  );

  const contextValue = useMemo(
    () => ({
      documents,
      activeJob,
      isImporting,
      storageSizes,
      totalStorageBytes,
      importPdf,
      retryDocument,
      deleteDocument,
      openDocument,
    }),
    [
      activeJob,
      deleteDocument,
      documents,
      importPdf,
      isImporting,
      openDocument,
      retryDocument,
      storageSizes,
      totalStorageBytes,
    ],
  );

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <DocumentsContext.Provider value={contextValue}>
      {children}
      {extractionMounted ? <ExtractionWebView ref={extractionRef} /> : null}
    </DocumentsContext.Provider>
  );
}

export function useDocuments(): DocumentsContextValue {
  const context = useContext(DocumentsContext);

  if (!context) {
    throw new Error("useDocuments must be used inside DocumentsProvider.");
  }

  return context;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
