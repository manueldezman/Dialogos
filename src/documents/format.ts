import type { DocumentStatus } from "@/documents/types";

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function documentStatusLabel(status: DocumentStatus) {
  if (status === "extracting") {
    return "Extracting";
  }

  if (status === "markdown_ready") {
    return "Text ready";
  }

  if (status === "preparing_audio") {
    return "Preparing audio";
  }

  if (status === "audio_ready") {
    return "Audio ready";
  }

  if (status === "audio_failed") {
    return "Audio needs resume";
  }

  return "Extraction failed";
}

export function formatDocumentCount(count: number) {
  return count === 1 ? "1 document" : `${count} documents`;
}
