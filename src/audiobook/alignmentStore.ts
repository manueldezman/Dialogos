import { EncodingType, File } from "expo-file-system";

import { ensureDocumentDirectory } from "@/documents/files";
import type { TimedWord } from "@/preparation/types";

const ALIGNMENT_NAME = "alignment.json";

export type SavedAlignment = {
  companionDocumentId: string;
  words: TimedWord[];
  createdAt: number;
};

function alignmentFile(documentId: string) {
  return new File(ensureDocumentDirectory(documentId), ALIGNMENT_NAME);
}

export async function saveAlignment(
  documentId: string,
  alignment: SavedAlignment,
) {
  await alignmentFile(documentId).write(JSON.stringify(alignment), {
    encoding: EncodingType.UTF8,
  });
}

export async function loadAlignment(
  documentId: string,
): Promise<SavedAlignment | null> {
  const file = alignmentFile(documentId);

  if (!file.exists || file.size <= 0) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(await file.text());

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const value = parsed as Record<string, unknown>;

    if (!Array.isArray(value.words) || value.words.length === 0) {
      return null;
    }

    return {
      companionDocumentId:
        typeof value.companionDocumentId === "string"
          ? value.companionDocumentId
          : "",
      words: value.words as TimedWord[],
      createdAt:
        typeof value.createdAt === "number" ? value.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}
