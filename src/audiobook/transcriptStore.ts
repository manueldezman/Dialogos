import { EncodingType, File } from "expo-file-system";

import { ensureDocumentDirectory } from "@/documents/files";
import type { AudiobookTranscript } from "./transcription";

const TRANSCRIPT_NAME = "transcript.json";

function transcriptFile(documentId: string) {
  return new File(ensureDocumentDirectory(documentId), TRANSCRIPT_NAME);
}

export async function saveTranscript(
  documentId: string,
  transcript: AudiobookTranscript,
) {
  await transcriptFile(documentId).write(JSON.stringify(transcript), {
    encoding: EncodingType.UTF8,
  });
}

export async function loadTranscript(
  documentId: string,
): Promise<AudiobookTranscript | null> {
  const file = transcriptFile(documentId);

  if (!file.exists || file.size <= 0) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(await file.text());

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const value = parsed as Partial<AudiobookTranscript>;

    if (!Array.isArray(value.words) || value.words.length === 0) {
      return null;
    }

    return {
      text: typeof value.text === "string" ? value.text : "",
      words: value.words,
      utterances: Array.isArray(value.utterances) ? value.utterances : [],
      createdAt:
        typeof value.createdAt === "number" ? value.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}
