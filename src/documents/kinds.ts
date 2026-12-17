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

export function isSupportedDocument(fileName: string, mimeType: string) {
  const lower = fileName.toLowerCase();

  return (
    /\.(pdf|epub|m4a|m4b|mp4)$/.test(lower) ||
    mimeType === "application/pdf" ||
    mimeType === "application/epub+zip" ||
    mimeType.startsWith("audio/")
  );
}
