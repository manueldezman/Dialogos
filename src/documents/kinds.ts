import type { DocumentKind } from "./types";

export function detectDocumentKind(
  fileName: string,
  mimeType: string,
): DocumentKind {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".epub") || mimeType === "application/epub+zip") {
    return "epub";
  }

  if (
    lower.endsWith(".html") ||
    lower.endsWith(".htm") ||
    mimeType === "text/html"
  ) {
    return "html";
  }

  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    mimeType === "text/plain" ||
    mimeType === "text/markdown"
  ) {
    return "text";
  }

  if (/\.(m4b|m4a|mp4)$/.test(lower) || mimeType.startsWith("audio/")) {
    return "audiobook";
  }

  return "pdf";
}

export function isSupportedDocument(fileName: string, mimeType: string) {
  const lower = fileName.toLowerCase();

  return (
    /\.(pdf|epub|html|htm|txt|md|markdown|m4a|m4b|mp4)$/.test(lower) ||
    mimeType === "application/pdf" ||
    mimeType === "application/epub+zip" ||
    mimeType === "text/html" ||
    mimeType === "text/plain" ||
    mimeType === "text/markdown" ||
    mimeType.startsWith("audio/")
  );
}

export function documentTypeLabel(kind: DocumentKind, fileName: string) {
  if (kind === "epub") {
    return "EPUB";
  }

  if (kind === "html") {
    return "HTML";
  }

  if (kind === "text") {
    const lower = fileName.toLowerCase();

    if (lower.endsWith(".md") || lower.endsWith(".markdown")) {
      return "MD";
    }

    return "TXT";
  }

  if (kind === "audiobook") {
    return "M4B";
  }

  return "PDF";
}
