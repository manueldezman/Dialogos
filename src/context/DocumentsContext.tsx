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
  assertEnoughStorage,
  copyFileToDocument,
  deleteDocumentFiles,
  deleteMarkdown,
  getDocumentStorageBytes,
  hasSourcePdf,
  copyPdfToDocument,
  isReadablePdf,
  readMarkdown,
  readSourcePdfBase64,
  SOURCE_AUDIOBOOK_NAME,
  SOURCE_EPUB_NAME,
  SOURCE_HTML_NAME,
  SOURCE_TEXT_NAME,
  sourceFile,
  writeAndConfirmMarkdown,
} from "@/documents/files";
import { detectDocumentKind, isSupportedDocument } from "@/documents/kinds";
import { alignTranscriptToText } from "@/audiobook/alignment";
import { saveAlignment } from "@/audiobook/alignmentStore";
import { readAudiobookChapters } from "@/audiobook/mp4Chapters";
import { transcribeAudiobook } from "@/audiobook/transcription";
import { loadTranscript, saveTranscript } from "@/audiobook/transcriptStore";
import { importEpub } from "@/ebook/epub";
import { htmlToMarkdown } from "@/ebook/htmlToMarkdown";
import { markPlainTextHeadings } from "@/ebook/textHeadings";
import { loadDocuments, saveDocuments, sortDocuments } from "@/documents/store";
import type { DocumentKind, StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { wavDurationSeconds } from "@/documents/decodeWavPcm16";
import { ExtractionWebView } from "@/extraction/ExtractionWebView";
import type { ExtractionWebViewHandle } from "@/extraction/ExtractionWebView";
import {
  chooseDocumentTitle,
  convertExtractionToMarkdown,
  countMarkdownWords,
} from "@/extraction/markdown";
import type { ExtractionProgress, ExtractionResult } from "@/extraction/types";
import {
  countSavedParagraphs,
  countSavedTimestamps,
  paragraphAudioFile,
  readParagraphMeta,
  saveParagraphAudio,
  saveParagraphTimestamps,
} from "@/preparation/audioFiles";
import {
  deepgramTranscript,
  transcribeParagraph,
} from "@/preparation/deepgramClient";
import { splitMarkdownIntoParagraphs } from "@/preparation/paragraphs";
import { clearReadingProgress } from "@/preparation/progress";
import { LocalNarrationError, synthesizeParagraph } from "@/preparation/ttsClient";
import type {
  ActiveAudioPreparation,
  PreparationStage,
} from "@/preparation/types";
import { matchWordsToTimestamps } from "@/preparation/wordMatching";
import { usePreferences } from "@/context/PreferencesContext";
import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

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

export type PickedDocument = {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
};

const TTS_REQUEST_TIMEOUT_MS = 180000;
const DEEPGRAM_REQUEST_TIMEOUT_MS = 120000;
const TRANSCRIBE_TIMEOUT_MS = 1800000;
const MAX_TRANSCRIBE_BYTES = 150 * 1024 * 1024;
const PREPARATION_BATCH_SIZE = 5;

type DocumentsContextValue = {
  documents: StoredDocument[];
  activeJob: ActiveExtraction | null;
  activeAudioJob: ActiveAudioPreparation | null;
  isImporting: boolean;
  isTranscribing: boolean;
  storageSizes: Record<string, number>;
  totalStorageBytes: number;
  pickDocument: () => Promise<PickedDocument | null>;
  importPickedDocument: (
    picked: PickedDocument,
    kind?: DocumentKind,
  ) => Promise<ImportResult>;
  retryDocument: (documentId: string) => Promise<void>;
  prepareDocumentAudio: (documentId: string) => Promise<void>;
  stopAudioPreparation: () => void;
  transcribeDocument: (documentId: string) => Promise<void>;
  attachCompanion: (audiobookId: string, companionId: string) => Promise<void>;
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
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const { preferences } = usePreferences();
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeJob, setActiveJob] = useState<ActiveExtraction | null>(null);
  const [activeAudioJob, setActiveAudioJob] =
    useState<ActiveAudioPreparation | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [storageSizes, setStorageSizes] = useState<Record<string, number>>({});
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const [extractionMounted, setExtractionMounted] = useState(false);

  const documentsRef = useRef<StoredDocument[]>([]);
  const activeJobRef = useRef<ActiveExtraction | null>(null);
  const audioJobRef = useRef<ActiveAudioPreparation | null>(null);
  const audioAbortRef = useRef<AbortController | null>(null);
  const audioStopRef = useRef(false);
  const transcribeAbortRef = useRef<AbortController | null>(null);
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

        if (document.status === "preparing_audio") {
          changed = true;
          return {
            ...document,
            status: "audio_failed" as const,
            errorMessage:
              "Audio preparation stopped before it finished. Saved paragraphs are kept. Resume to continue.",
            updatedAt: Date.now(),
          };
        }

        if (document.status === "preparing_timestamps") {
          changed = true;
          return {
            ...document,
            status: "timestamps_failed" as const,
            errorMessage:
              "Word matching stopped before it finished. Saved timestamps are kept. Resume to continue.",
            updatedAt: Date.now(),
          };
        }

        if (
          document.status === "markdown_ready" &&
          !hasSourcePdf(document.id)
        ) {
          changed = true;
          return {
            ...document,
            status: "extraction_failed" as const,
            errorMessage:
              "The source PDF is missing. Delete this document and import it again.",
            updatedAt: Date.now(),
          };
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

  const pickDocument = useCallback(async (): Promise<PickedDocument | null> => {
    if (activeJobRef.current) {
      throw new Error(
        "Dialogos is already extracting a document. Wait for it to finish.",
      );
    }

    if (importingRef.current) {
      return null;
    }

    importingRef.current = true;
    setIsImporting(true);

    try {
      await closeKeyboardBeforeNativePicker();

      const pickerResult = await DocumentPicker.getDocumentAsync({
        // Android file providers disagree about MIME types, so show every
        // file and validate the type after the choice.
        type: "*/*",
        // On Android, Expo Go scopes file access to the app sandbox. A picker
        // cache copy sits outside that scope, so copy from the content URI.
        copyToCacheDirectory: Platform.OS !== "android",
        multiple: false,
      });

      if (pickerResult.canceled) {
        return null;
      }

      const asset = pickerResult.assets?.[0];

      if (!asset) {
        throw new Error("No document was selected.");
      }

      const fileName = asset.name?.trim() || "Document";
      const mimeType = asset.mimeType ?? "";

      if (!isSupportedDocument(fileName, mimeType)) {
        throw new Error(
          "Select a PDF, EPUB, HTML, TXT, Markdown, M4A, or M4B file.",
        );
      }

      return {
        uri: asset.uri,
        name: fileName,
        mimeType,
        size: asset.size ?? null,
      };
    } finally {
      importingRef.current = false;
      setIsImporting(false);
    }
  }, []);

  const importPickedDocument = useCallback(
    async (
      picked: PickedDocument,
      kindOverride?: DocumentKind,
    ): Promise<ImportResult> => {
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
        assertEnoughStorage((picked.size ?? 0) + 50 * 1024 * 1024);
        const fileName = picked.name;
        const kind =
          kindOverride ?? detectDocumentKind(fileName, picked.mimeType);
        const documentId = createDocumentId();
        createdDocumentId = documentId;
        const now = Date.now();

        if (kind === "epub") {
          const source = await copyFileToDocument(
            documentId,
            picked.uri,
            SOURCE_EPUB_NAME,
          );
          const imported = await importEpub(documentId, await source.bytes());
          const markdownBytes = await writeAndConfirmMarkdown(
            documentId,
            imported.markdown,
          );
          const document: StoredDocument = {
            id: documentId,
            kind,
            title: chooseDocumentTitle(imported.title, fileName),
            fileName,
            status: "markdown_ready",
            createdAt: now,
            updatedAt: now,
            lastOpenedAt: null,
            pageCount: null,
            wordCount: countMarkdownWords(imported.markdown),
            ocrPageCount: null,
            markdownBytes,
            audioParagraphCount: null,
            audioParagraphsReady: null,
            readyParagraphs: null,
            chapters: imported.chapterTitles.map((title) => ({
              title,
              start: 0,
            })),
            companionDocumentId: null,
            narrationVoiceId: null,
            errorMessage: null,
          };

          await commitDocuments([document, ...documentsRef.current]);
          refreshStorage(documentsRef.current);
          createdDocumentId = null;
          return "started";
        }

        if (kind === "html" || kind === "text") {
          const source = await copyFileToDocument(
            documentId,
            picked.uri,
            kind === "html" ? SOURCE_HTML_NAME : SOURCE_TEXT_NAME,
          );
          const raw = await source.text();
          const markdown =
            kind === "html" ? htmlToMarkdown(raw) : markPlainTextHeadings(raw);

          if (!markdown.trim()) {
            throw new Error("Dialogos found no readable text in this file.");
          }

          const markdownBytes = await writeAndConfirmMarkdown(
            documentId,
            markdown,
          );
          const document: StoredDocument = {
            id: documentId,
            kind,
            title: chooseDocumentTitle(null, fileName),
            fileName,
            status: "markdown_ready",
            createdAt: now,
            updatedAt: now,
            lastOpenedAt: null,
            pageCount: null,
            wordCount: countMarkdownWords(markdown),
            ocrPageCount: null,
            markdownBytes,
            audioParagraphCount: null,
            audioParagraphsReady: null,
            readyParagraphs: null,
            chapters: null,
            companionDocumentId: null,
            narrationVoiceId: null,
            errorMessage: null,
          };

          await commitDocuments([document, ...documentsRef.current]);
          refreshStorage(documentsRef.current);
          createdDocumentId = null;
          return "started";
        }

        if (kind === "audiobook") {
          const source = await copyFileToDocument(
            documentId,
            picked.uri,
            SOURCE_AUDIOBOOK_NAME,
          );
          let chapters: StoredDocument["chapters"] = null;

          try {
            const parsed = await readAudiobookChapters(source);
            chapters = parsed.length > 0 ? parsed : null;
          } catch {
            // The audiobook still plays without chapter markers.
          }

          const document: StoredDocument = {
            id: documentId,
            kind,
            title: chooseDocumentTitle(null, fileName),
            fileName,
            status: "narration_ready",
            createdAt: now,
            updatedAt: now,
            lastOpenedAt: null,
            pageCount: null,
            wordCount: null,
            ocrPageCount: null,
            markdownBytes: 0,
            audioParagraphCount: null,
            audioParagraphsReady: null,
            readyParagraphs: null,
            chapters,
            companionDocumentId: null,
            narrationVoiceId: null,
            errorMessage: null,
          };

          await commitDocuments([document, ...documentsRef.current]);
          refreshStorage(documentsRef.current);
          createdDocumentId = null;
          return "started";
        }

        await copyPdfToDocument(documentId, picked.uri);

        if (!isReadablePdf(documentId)) {
          throw new Error(
            "Dialogos cannot read this file. Select a valid PDF.",
          );
        }

        const document: StoredDocument = {
          id: documentId,
          kind: "pdf",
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
          audioParagraphCount: null,
          audioParagraphsReady: null,
          readyParagraphs: null,
          chapters: null,
          companionDocumentId: null,
          narrationVoiceId: null,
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
          : new Error("Dialogos could not import the document. Try again.");
      } finally {
        importingRef.current = false;
        setIsImporting(false);
      }
    },
    [commitDocuments, refreshStorage, startExtraction],
  );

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

  const stopAudioPreparation = useCallback(() => {
    audioStopRef.current = true;
    audioAbortRef.current?.abort();
  }, []);

  const prepareDocumentAudio = useCallback(
    async (documentId: string) => {
      if (activeJobRef.current) {
        throw new Error(
          "Wait for text extraction to finish before you prepare narration.",
        );
      }

      if (audioJobRef.current) {
        throw new Error("Preparation is already running.");
      }

      const target = documentsRef.current.find(
        (document) => document.id === documentId,
      );

      if (!target) {
        throw new Error("This document is no longer in the library.");
      }

      const narrationVoiceId = preferences.narrationVoiceId;
      const voiceChanged = target.narrationVoiceId !== narrationVoiceId;

      if (target.status === "narration_ready" && !voiceChanged) {
        return;
      }

      if (target.status === "extraction_failed") {
        throw new Error(
          "Finish text extraction for this document before you prepare narration.",
        );
      }

      let markdown: string;

      try {
        markdown = await readMarkdown(documentId);
      } catch {
        throw new Error("The extracted text is missing. Import the PDF again.");
      }

      const paragraphs = splitMarkdownIntoParagraphs(markdown);

      if (paragraphs.length === 0) {
        throw new Error(
          "Dialogos found no paragraphs to narrate in this document.",
        );
      }

      const total = paragraphs.length;
      const canMatch = Boolean(preferences.deepgramApiKey.trim());
      let audioReady = await countSavedParagraphs(
        documentId,
        total,
        narrationVoiceId,
      );
      let timestampsReady = canMatch
        ? await countSavedTimestamps(documentId, total, narrationVoiceId)
        : 0;
      let playable = 0;

      for (let position = 1; position <= total; position += 1) {
        const audioFile = paragraphAudioFile(documentId, position);

        if (!audioFile.exists || audioFile.size <= 0) {
          break;
        }

        const meta = await readParagraphMeta(documentId, position);

        if (!meta || meta.voiceId !== narrationVoiceId) {
          break;
        }

        if (canMatch && (!meta.words || meta.words.length === 0)) {
          break;
        }

        playable += 1;
      }

      assertEnoughStorage(100 * 1024 * 1024);

      const job: ActiveAudioPreparation = {
        documentId,
        title: target.title,
        message:
          audioReady < total
            ? "Checking saved audio"
            : "Checking saved word timestamps",
        stage: audioReady < total ? "audio" : "timestamps",
        audioReady,
        timestampsReady,
        totalParagraphs: total,
        withTimestamps: canMatch,
        audioWorkMs: 0,
        audioWorkCount: 0,
        timestampWorkMs: 0,
        timestampWorkCount: 0,
        percent: Math.round(
          ((audioReady + timestampsReady) /
            (canMatch ? 2 * total : total)) *
            100,
        ),
        startedAt: Date.now(),
      };

      audioJobRef.current = job;
      setActiveAudioJob(job);
      audioStopRef.current = false;

      const updateJob = (patch: Partial<ActiveAudioPreparation>) => {
        const current = audioJobRef.current;

        if (!current || current.documentId !== documentId) {
          return;
        }

        const updated = { ...current, ...patch };
        const totalUnits = updated.withTimestamps
          ? 2 * updated.totalParagraphs
          : updated.totalParagraphs;
        updated.percent = Math.round(
          ((updated.audioReady + updated.timestampsReady) / totalUnits) * 100,
        );
        audioJobRef.current = updated;
        setActiveAudioJob(updated);
      };

      let audioWarmupSkipped = false;

      const recordAudioGenerated = (
        workMs: number,
        patch: Partial<ActiveAudioPreparation>,
      ) => {
        const current = audioJobRef.current;

        if (!current || current.documentId !== documentId) {
          return;
        }

        if (!audioWarmupSkipped) {
          audioWarmupSkipped = true;
          updateJob(patch);
          return;
        }

        updateJob({
          ...patch,
          audioWorkMs: current.audioWorkMs + workMs,
          audioWorkCount: current.audioWorkCount + 1,
        });
      };

      const recordTimestampGenerated = (
        workMs: number,
        patch: Partial<ActiveAudioPreparation>,
      ) => {
        const current = audioJobRef.current;

        if (!current || current.documentId !== documentId) {
          return;
        }

        updateJob({
          ...patch,
          timestampWorkMs: current.timestampWorkMs + workMs,
          timestampWorkCount: current.timestampWorkCount + 1,
        });
      };

      const setStatus = async (
        status: StoredDocument["status"],
        message: string | null,
        readyForPlayback: number,
      ) => {
        try {
          await commitDocuments(
            documentsRef.current.map((document) =>
              document.id === documentId
                ? {
                    ...document,
                    status,
                    audioParagraphCount: total,
                    audioParagraphsReady: audioReady,
                    readyParagraphs: readyForPlayback,
                    narrationVoiceId:
                      audioReady > 0 ? narrationVoiceId : null,
                    errorMessage: message,
                    updatedAt: Date.now(),
                  }
                : document,
            ),
          );
        } catch {
          // The in-memory state still shows the latest preparation state.
        }
      };

      const finishJob = () => {
        audioJobRef.current = null;
        setActiveAudioJob(null);
        audioStopRef.current = false;
        refreshStorage(documentsRef.current);
      };

      await setStatus("preparing_audio", null, playable);

      let failureMessage: string | null = null;
      let stopped = false;
      const failedStage = { current: "audio" as PreparationStage };

      const runAudio = async (paragraph: { index: number; text: string }) => {
        const savedFile = paragraphAudioFile(documentId, paragraph.index);

        if (savedFile.exists && savedFile.size > 0) {
          const savedMeta = await readParagraphMeta(documentId, paragraph.index);

          if (savedMeta?.voiceId === narrationVoiceId) {
            return;
          }
        }

        const controller = new AbortController();
        audioAbortRef.current = controller;
        const timeout = setTimeout(
          () => controller.abort(),
          TTS_REQUEST_TIMEOUT_MS,
        );

        updateJob({
          stage: "audio",
          message: `Generating audio for paragraph ${paragraph.index} of ${total}`,
        });

        try {
          const workStartedAt = Date.now();
          assertEnoughStorage(10 * 1024 * 1024);
          const bytes = await synthesizeParagraph({
            text: paragraph.text,
            voiceId: preferences.narrationVoiceId,
            voiceSampleUri: preferences.narrationVoiceSampleUri,
            signal: controller.signal,
          });
          await saveParagraphAudio(
            documentId,
            paragraph,
            bytes,
            narrationVoiceId,
          );
          audioReady += 1;
          recordAudioGenerated(Date.now() - workStartedAt, {
            audioReady,
            message: `Saved audio for paragraph ${audioReady} of ${total}`,
          });
        } catch (error) {
          failedStage.current = "audio";

          if (controller.signal.aborted) {
            if (audioStopRef.current) {
              stopped = true;
            } else {
              failureMessage =
                "The narration engine did not answer in time. Try again.";
            }
          } else if (error instanceof LocalNarrationError && error.code === "model_missing") {
            failureMessage = "The narration model is not downloaded.";
          } else if (error instanceof LocalNarrationError && error.code === "voice_missing") {
            failureMessage = "The voice sample is missing.";
          } else if (error instanceof LocalNarrationError) {
            failureMessage = error.message;
          } else if (
            error instanceof TypeError ||
            /network request failed/i.test(errorMessage(error, ""))
          ) {
            failureMessage = "Dialogos cannot reach the narration engine. Check Settings and try again.";
          } else {
            failureMessage = errorMessage(
              error,
              "Audio preparation failed. Saved paragraphs are kept.",
            );
          }
        } finally {
          clearTimeout(timeout);
          audioAbortRef.current = null;
        }
      };

      const runTimestamps = async (paragraph: {
        index: number;
        text: string;
      }) => {
        const meta = await readParagraphMeta(documentId, paragraph.index);

        if (
          meta?.words &&
          meta.words.length > 0 &&
          meta.voiceId === narrationVoiceId
        ) {
          return;
        }

        const controller = new AbortController();
        audioAbortRef.current = controller;
        const timeout = setTimeout(
          () => controller.abort(),
          DEEPGRAM_REQUEST_TIMEOUT_MS,
        );

        updateJob({
          stage: "timestamps",
          message: `Matching words for paragraph ${paragraph.index} of ${total}`,
        });

        try {
          const workStartedAt = Date.now();
          const bytes = await paragraphAudioFile(
            documentId,
            paragraph.index,
          ).bytes();
          const durationSeconds = wavDurationSeconds(bytes);
          const recognized = await transcribeParagraph({
            apiKey: preferences.deepgramApiKey,
            bytes,
            signal: controller.signal,
          });
          const words = matchWordsToTimestamps(
            paragraph.text,
            recognized,
            durationSeconds,
          );
          await saveParagraphTimestamps(documentId, paragraph.index, {
            words,
            transcript: deepgramTranscript(recognized),
          });
          timestampsReady += 1;
          recordTimestampGenerated(Date.now() - workStartedAt, {
            timestampsReady,
            message:
              recognized.length > 0
                ? `Matched words for paragraph ${timestampsReady} of ${total}`
                : `Used approximate timings for paragraph ${timestampsReady} of ${total}`,
          });
        } catch (error) {
          failedStage.current = "timestamps";

          if (controller.signal.aborted) {
            if (audioStopRef.current) {
              stopped = true;
            } else {
              failureMessage =
                "Deepgram did not answer in time. Check the internet connection and resume.";
            }
          } else if (
            error instanceof TypeError ||
            /network request failed/i.test(errorMessage(error, ""))
          ) {
            failureMessage =
              "Dialogos cannot reach Deepgram. Check the internet connection and resume.";
          } else {
            failureMessage = errorMessage(
              error,
              "Word matching failed. Saved timestamps are kept.",
            );
          }
        } finally {
          clearTimeout(timeout);
          audioAbortRef.current = null;
        }
      };

      if (!canMatch) {
        for (
          let batchStart = 0;
          batchStart < total;
          batchStart += PREPARATION_BATCH_SIZE
        ) {
          if (stopped || failureMessage) {
            break;
          }

          const batch = paragraphs.slice(
            batchStart,
            batchStart + PREPARATION_BATCH_SIZE,
          );
          const batchEnd = batchStart + batch.length;

          if (batchEnd <= playable) {
            continue;
          }

          for (const paragraph of batch) {
            if (audioStopRef.current) {
              stopped = true;
              break;
            }

            await runAudio(paragraph);

            if (stopped || failureMessage) {
              break;
            }
          }

          if (stopped || failureMessage) {
            break;
          }

          let batchReady = true;

          for (const paragraph of batch) {
            const audioFile = paragraphAudioFile(documentId, paragraph.index);
            const meta = await readParagraphMeta(documentId, paragraph.index);

            if (
              !audioFile.exists ||
              audioFile.size <= 0 ||
              !meta ||
              meta.voiceId !== narrationVoiceId
            ) {
              batchReady = false;
              break;
            }
          }

          if (batchReady) {
            playable = batchEnd;
            await setStatus("preparing_audio", null, playable);
            updateJob({
              message: `Batch ready. ${playable} of ${total} paragraphs can play.`,
            });
          }
        }

        if (stopped || failureMessage) {
          await setStatus(
            "audio_failed",
            stopped
              ? "Preparation stopped. Saved audio is kept. Resume to continue."
              : failureMessage,
            playable,
          );
        } else {
          await setStatus("audio_ready", null, playable);
        }

        finishJob();
        return;
      }

      for (
        let batchStart = 0;
        batchStart < total;
        batchStart += PREPARATION_BATCH_SIZE
      ) {
        if (stopped || failureMessage) {
          break;
        }

        const batch = paragraphs.slice(
          batchStart,
          batchStart + PREPARATION_BATCH_SIZE,
        );
        const batchEnd = batchStart + batch.length;

        if (batchEnd <= playable) {
          continue;
        }

        for (const paragraph of batch) {
          if (audioStopRef.current) {
            stopped = true;
            break;
          }

          await runAudio(paragraph);

          if (stopped || failureMessage) {
            break;
          }
        }

        if (stopped || failureMessage) {
          break;
        }

        for (const paragraph of batch) {
          if (audioStopRef.current) {
            stopped = true;
            break;
          }

          await runTimestamps(paragraph);

          if (stopped || failureMessage) {
            break;
          }
        }

        if (stopped || failureMessage) {
          break;
        }

        let batchReady = true;

        for (const paragraph of batch) {
          const audioFile = paragraphAudioFile(documentId, paragraph.index);
          const meta = await readParagraphMeta(documentId, paragraph.index);

          if (
            !audioFile.exists ||
            audioFile.size <= 0 ||
            !meta ||
            meta.voiceId !== narrationVoiceId ||
            !meta.words ||
            meta.words.length === 0
          ) {
            batchReady = false;
            break;
          }
        }

        if (batchReady) {
          playable = batchEnd;
          await setStatus("preparing_audio", null, playable);
          updateJob({
            message: `Batch ready. ${playable} of ${total} paragraphs can play.`,
          });
        }
      }

      if (stopped) {
        await setStatus(
          failedStage.current === "timestamps"
            ? "timestamps_failed"
            : "audio_failed",
          "Preparation stopped. Saved work is kept. Resume to continue.",
          playable,
        );
      } else if (failureMessage) {
        await setStatus(
          failedStage.current === "timestamps"
            ? "timestamps_failed"
            : "audio_failed",
          failureMessage,
          playable,
        );
      } else {
        await setStatus("narration_ready", null, total);
      }

      finishJob();
    },
    [
      commitDocuments,
      preferences.deepgramApiKey,
      preferences.narrationVoiceId,
      preferences.narrationVoiceSampleUri,
      refreshStorage,
    ],
  );


  const alignCompanionText = useCallback(async (audiobookId: string) => {
    const audiobook = documentsRef.current.find(
      (document) => document.id === audiobookId,
    );
    const companionId = audiobook?.companionDocumentId;

    if (!companionId) {
      return;
    }

    try {
      const transcript = await loadTranscript(audiobookId);

      if (!transcript) {
        return;
      }

      const companionMarkdown = await readMarkdown(companionId);
      const words = alignTranscriptToText(companionMarkdown, transcript.words);

      if (words.length === 0) {
        return;
      }

      await saveAlignment(audiobookId, {
        companionDocumentId: companionId,
        words,
        createdAt: Date.now(),
      });
    } catch {
      // Alignment is a convenience. The transcript stays available.
    }
  }, []);

  const transcribeDocument = useCallback(
    async (documentId: string) => {
      if (transcribeAbortRef.current) {
        throw new Error("Transcription is already running.");
      }

      const target = documentsRef.current.find(
        (document) => document.id === documentId,
      );

      if (!target) {
        throw new Error("This document is no longer in the library.");
      }

      if (target.kind !== "audiobook") {
        throw new Error("Only audiobooks can be transcribed.");
      }

      const apiKey = preferences.deepgramApiKey.trim();

      if (!apiKey) {
        throw new Error("Add your Deepgram API key in Settings first.");
      }

      const file = sourceFile(documentId, SOURCE_AUDIOBOOK_NAME);

      if (!file.exists || file.size <= 0) {
        throw new Error("The saved audiobook is missing.");
      }

      if (file.size > MAX_TRANSCRIBE_BYTES) {
        throw new Error(
          `This audiobook is larger than ${Math.round(
            MAX_TRANSCRIBE_BYTES / (1024 * 1024),
          )} MB. Deepgram transcription needs a smaller file for now.`,
        );
      }

      const controller = new AbortController();
      transcribeAbortRef.current = controller;
      const timeout = setTimeout(
        () => controller.abort(),
        TRANSCRIBE_TIMEOUT_MS,
      );
      setIsTranscribing(true);

      try {
        const transcript = await transcribeAudiobook({
          apiKey,
          file,
          signal: controller.signal,
        });
        await saveTranscript(documentId, transcript);
        await alignCompanionText(documentId);
      } catch (error) {
        if (controller.signal.aborted) {
          throw new Error(
            "Deepgram did not answer in time. Try again with a shorter file.",
          );
        }

        throw error;
      } finally {
        clearTimeout(timeout);
        transcribeAbortRef.current = null;
        setIsTranscribing(false);
        refreshStorage(documentsRef.current);
      }
    },
    [alignCompanionText, preferences.deepgramApiKey, refreshStorage],
  );

  const attachCompanion = useCallback(
    async (audiobookId: string, companionId: string) => {
      const audiobook = documentsRef.current.find(
        (document) => document.id === audiobookId,
      );

      if (!audiobook || audiobook.kind !== "audiobook") {
        throw new Error("This document is not an audiobook.");
      }

      const companion = documentsRef.current.find(
        (document) => document.id === companionId,
      );

      if (!companion || companion.kind === "audiobook") {
        throw new Error("Select an ebook from the library.");
      }

      await commitDocuments(
        documentsRef.current.map((document) =>
          document.id === audiobookId
            ? {
                ...document,
                companionDocumentId: companionId,
                updatedAt: Date.now(),
              }
            : document,
        ),
      );
      await alignCompanionText(audiobookId);
    },
    [alignCompanionText, commitDocuments],
  );

  const deleteDocument = useCallback(
    async (documentId: string) => {
      if (
        activeJobRef.current?.documentId === documentId ||
        audioJobRef.current?.documentId === documentId
      ) {
        throw new Error(
          "Wait for preparation to finish before deleting this document.",
        );
      }

      if (
        !documentsRef.current.some((document) => document.id === documentId)
      ) {
        return;
      }

      try {
        deleteDocumentFiles(documentId);
      } catch {
        throw new Error(
          "Dialogos could not delete the document files. Try again.",
        );
      }

      void clearReadingProgress(documentId);

      const next = documentsRef.current
        .filter((document) => document.id !== documentId)
        .map((document) =>
          document.companionDocumentId === documentId
            ? { ...document, companionDocumentId: null }
            : document,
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

      if (!target || !isDocumentReadable(target.status)) {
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
      activeAudioJob,
      isImporting,
      isTranscribing,
      storageSizes,
      totalStorageBytes,
      pickDocument,
      importPickedDocument,
      retryDocument,
      prepareDocumentAudio,
      stopAudioPreparation,
      transcribeDocument,
      attachCompanion,
      deleteDocument,
      openDocument,
    }),
    [
      activeAudioJob,
      activeJob,
      attachCompanion,
      deleteDocument,
      documents,
      pickDocument,
      importPickedDocument,
      isImporting,
      isTranscribing,
      openDocument,
      prepareDocumentAudio,
      retryDocument,
      stopAudioPreparation,
      storageSizes,
      transcribeDocument,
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    loading: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
