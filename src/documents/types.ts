export type DocumentStatus =
  | "extracting"
  | "markdown_ready"
  | "extraction_failed"
  | "preparing_audio"
  | "audio_ready"
  | "audio_failed";

export type StoredDocument = {
  id: string;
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
  errorMessage: string | null;
};

export function isDocumentReadable(status: DocumentStatus) {
  return status !== "extracting";
}
