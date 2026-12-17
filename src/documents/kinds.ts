import type { DocumentKind } from "./types";

export function detectDocumentKind(
  fileName: string,
  mimeType: string,
): DocumentKind {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".epub") || mimeType === "application/epub+zip") {
    return "epub";
  }

  if (/\.(m4b|m4a|mp4)$/.test(lower) || mimeType.startsWith("audio/")) {
    return "audiobook";
  }

  return "pdf";
}
