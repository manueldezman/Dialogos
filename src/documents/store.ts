import AsyncStorage from "@react-native-async-storage/async-storage";

import type {
  DocumentKind,
  DocumentStatus,
  StoredDocument,
} from "@/documents/types";

const STORAGE_KEY = "@dialogos/documents";
const DOCUMENT_KINDS: DocumentKind[] = [
  "pdf",
  "epub",
  "html",
  "text",
  "audiobook",
];
const DOCUMENT_STATUSES: DocumentStatus[] = [
  "extracting",
  "markdown_ready",
  "extraction_failed",
  "preparing_audio",
  "audio_ready",
  "audio_failed",
  "preparing_timestamps",
  "timestamps_failed",
  "narration_ready",
];

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function optionalNumber(value: unknown) {
  return isFiniteNumber(value) && value >= 0 ? value : null;
}

function normalizeDocument(raw: unknown): StoredDocument | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const value = raw as Record<string, unknown>;

  if (typeof value.id !== "string" || !value.id.trim()) {
    return null;
  }

  const fileName =
    typeof value.fileName === "string" && value.fileName.trim()
      ? value.fileName.trim()
      : "Document.pdf";
  const title =
    typeof value.title === "string" && value.title.trim()
      ? value.title.trim()
      : fileName.replace(/\.[^.]+$/, "");
  const status = DOCUMENT_STATUSES.includes(value.status as DocumentStatus)
    ? (value.status as DocumentStatus)
    : "extraction_failed";
  const createdAt = isFiniteNumber(value.createdAt)
    ? value.createdAt
    : Date.now();
  const updatedAt = isFiniteNumber(value.updatedAt)
    ? value.updatedAt
    : createdAt;
  const markdownBytes = optionalNumber(value.markdownBytes) ?? 0;
  const kind = DOCUMENT_KINDS.includes(value.kind as DocumentKind)
    ? (value.kind as DocumentKind)
    : "pdf";
  const chapters = Array.isArray(value.chapters)
    ? value.chapters
        .map((chapter) => {
          if (!chapter || typeof chapter !== "object") {
            return null;
          }

          const entry = chapter as Record<string, unknown>;

          if (typeof entry.title !== "string") {
            return null;
          }

          return {
            title: entry.title,
            start: isFiniteNumber(entry.start) ? entry.start : 0,
          };
        })
        .filter(
          (chapter): chapter is { title: string; start: number } =>
            chapter !== null,
        )
    : null;
  const audioParagraphCount = optionalNumber(value.audioParagraphCount);
  const audioParagraphsReady = optionalNumber(value.audioParagraphsReady);
  const readyParagraphs =
    optionalNumber(value.readyParagraphs) ??
    (status === "narration_ready" ? audioParagraphCount : null);

  return {
    id: value.id,
    kind,
    title,
    fileName,
    status,
    createdAt,
    updatedAt,
    lastOpenedAt: optionalNumber(value.lastOpenedAt),
    pageCount: optionalNumber(value.pageCount),
    wordCount: optionalNumber(value.wordCount),
    ocrPageCount: optionalNumber(value.ocrPageCount),
    markdownBytes,
    audioParagraphCount,
    audioParagraphsReady,
    readyParagraphs,
    chapters,
    companionDocumentId:
      typeof value.companionDocumentId === "string" &&
      value.companionDocumentId.trim()
        ? value.companionDocumentId
        : null,
    narrationVoiceId:
      typeof value.narrationVoiceId === "string" &&
      value.narrationVoiceId.trim()
        ? value.narrationVoiceId
        : null,
    errorMessage:
      typeof value.errorMessage === "string" && value.errorMessage.trim()
        ? value.errorMessage
        : null,
  };
}

export function sortDocuments(documents: StoredDocument[]) {
  return [...documents].sort(
    (left, right) =>
      (right.lastOpenedAt ?? right.createdAt) -
      (left.lastOpenedAt ?? left.createdAt),
  );
}

export async function loadDocuments() {
  try {
    const storedValue = await AsyncStorage.getItem(STORAGE_KEY);

    if (!storedValue) {
      return [];
    }

    const parsed: unknown = JSON.parse(storedValue);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return sortDocuments(
      parsed
        .map(normalizeDocument)
        .filter((document): document is StoredDocument => document !== null),
    );
  } catch {
    return [];
  }
}

export async function saveDocuments(documents: StoredDocument[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
}
