export type DocumentStatus =
  | "extracting"
  | "markdown_ready"
  | "extraction_failed";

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
  errorMessage: string | null;
};
