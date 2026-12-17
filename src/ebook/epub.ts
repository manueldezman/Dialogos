import { Directory, File } from "expo-file-system";
import { unzipSync } from "fflate";

import {
  documentsDirectory,
  ensureDocumentDirectory,
} from "@/documents/files";
import { parseEpub } from "./epubParser";

export const EPUB_DIRECTORY = "epub";
export const EPUB_READER_FILE = "dialogos-reader.html";

export function epubReaderFile(documentId: string) {
  return new File(
    documentsDirectory(),
    documentId,
    EPUB_DIRECTORY,
    EPUB_READER_FILE,
  );
}

export type ImportedEpub = {
  title: string | null;
  markdown: string;
  chapterTitles: string[];
  readerFile: File;
};

export async function importEpub(
  documentId: string,
  bytes: Uint8Array,
): Promise<ImportedEpub> {
  const entries = unzipSync(bytes);
  const root = new Directory(
    ensureDocumentDirectory(documentId),
    EPUB_DIRECTORY,
  );

  if (root.exists) {
    root.delete();
  }

  root.create({ intermediates: true, idempotent: true });

  for (const [name, data] of Object.entries(entries)) {
    const normalized = name.replace(/\\/g, "/");

    if (!normalized || normalized.endsWith("/")) {
      continue;
    }

    const segments = normalized
      .split("/")
      .filter((segment) => segment && segment !== "." && segment !== "..");

    if (segments.length === 0) {
      continue;
    }

    const parent = new Directory(root, ...segments.slice(0, -1));

    if (!parent.exists) {
      parent.create({ intermediates: true, idempotent: true });
    }

    await new File(root, ...segments).write(data);
  }

  const parsed = parseEpub(entries);
  const readerFile = new File(root, EPUB_READER_FILE);
  await readerFile.write(parsed.readerHtml);

  return {
    title: parsed.title,
    markdown: parsed.markdown,
    chapterTitles: parsed.chapterTitles,
    readerFile,
  };
}
