export type DocumentKind = "pdf" | "epub" | "html" | "text" | "audiobook";

export type StoredChapter = {
  title: string;
  start: number;
};

export type DocumentStatus =
  | "extracting"
  | "markdown_ready"
  | "extraction_failed"
  | "preparing_audio"
  | "audio_ready"
  | "audio_failed"
  | "preparing_timestamps"
  | "timestamps_failed"
  | "narration_ready";

export type StoredDocument = {
  id: string;
  kind: DocumentKind;
  title: string;
  fileName: string;
  status: DocumentStatus;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number | null;
  pageCount: number | null;
  wordCount: number | null;
  ocrPageCount: number | null;
  markdownBytes: number;
  audioParagraphCount: number | null;
  audioParagraphsReady: number | null;
  readyParagraphs: number | null;
  chapters: StoredChapter[] | null;
  companionDocumentId: string | null;
  errorMessage: string | null;
};

export function isDocumentReadable(status: DocumentStatus) {
  return status !== "extracting";
}
