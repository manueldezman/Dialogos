export type ExtractedLine = {
  text: string;
  fontSize?: number;
  y?: number;
  isOcr?: boolean;
};

export type ExtractedPage = {
  number: number;
  width?: number;
  height?: number;
  isOcr: boolean;
  lines: ExtractedLine[];
};

export type ExtractionResult = {
  metadataTitle: string | null;
  pageCount: number;
  ocrPageCount: number;
  pages: ExtractedPage[];
};

export type ExtractionProgress = {
  page: number;
  totalPages: number;
  message: string;
  percent: number;
};

export type ExtractionInput = {
  requestId: string;
  base64: string;
  fileName: string;
};
