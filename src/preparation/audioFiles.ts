import { Directory, EncodingType, File } from "expo-file-system";

import { ensureDocumentDirectory } from "@/documents/files";
import type { NarrationParagraph } from "./paragraphs";
import type { TimedWord } from "./types";

const AUDIO_DIRECTORY = "audio";

export type ParagraphMeta = {
  index: number;
  text: string;
  bytes: number;
  createdAt: number;
  voiceId?: string;
  words?: TimedWord[];
  transcript?: string;
  timestampsAt?: number;
};

export type ParagraphTimestamps = {
  words: TimedWord[];
  transcript: string;
};

function existingAudioDirectory(documentId: string) {
  return new Directory(ensureDocumentDirectory(documentId), AUDIO_DIRECTORY);
}

function audioDirectory(documentId: string) {
  const directory = existingAudioDirectory(documentId);

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  return directory;
}

function paragraphFileName(index: number) {
  return `paragraph-${String(index).padStart(4, "0")}`;
}

export function paragraphAudioFile(documentId: string, index: number) {
  return new File(
    existingAudioDirectory(documentId),
    `${paragraphFileName(index)}.wav`,
  );
}

function paragraphMetaFile(documentId: string, index: number) {
  return new File(
    existingAudioDirectory(documentId),
    `${paragraphFileName(index)}.json`,
  );
}

export async function countSavedParagraphs(
  documentId: string,
  total: number,
  voiceId?: string,
) {
  let saved = 0;

  for (let index = 1; index <= total; index += 1) {
    const file = paragraphAudioFile(documentId, index);

    if (!file.exists || file.size <= 0) {
      continue;
    }

    if (voiceId) {
      const meta = await readParagraphMeta(documentId, index);
      if (meta?.voiceId !== voiceId) {
        continue;
      }
    }

    saved += 1;
  }

  return saved;
}

export async function readParagraphMeta(
  documentId: string,
  index: number,
): Promise<ParagraphMeta | null> {
  const file = paragraphMetaFile(documentId, index);

  if (!file.exists) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(await file.text());

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    return parsed as ParagraphMeta;
  } catch {
    return null;
  }
}

export async function countSavedTimestamps(
  documentId: string,
  total: number,
  voiceId?: string,
) {
  let saved = 0;

  for (let index = 1; index <= total; index += 1) {
    const meta = await readParagraphMeta(documentId, index);

    if (
      meta?.words &&
      meta.words.length > 0 &&
      (!voiceId || meta.voiceId === voiceId)
    ) {
      saved += 1;
    }
  }

  return saved;
}

export async function saveParagraphAudio(
  documentId: string,
  paragraph: NarrationParagraph,
  bytes: Uint8Array,
  voiceId?: string,
) {
  audioDirectory(documentId);

  const audioFile = paragraphAudioFile(documentId, paragraph.index);
  await audioFile.write(bytes);

  if (!audioFile.exists || audioFile.size <= 0) {
    throw new Error("Dialogos could not save the paragraph audio.");
  }

  const metaFile = paragraphMetaFile(documentId, paragraph.index);
  await metaFile.write(
    JSON.stringify({
      index: paragraph.index,
      text: paragraph.text,
      bytes: audioFile.size,
      createdAt: Date.now(),
      ...(voiceId ? { voiceId } : {}),
    }),
    { encoding: EncodingType.UTF8 },
  );

  return audioFile.size;
}

export async function saveParagraphTimestamps(
  documentId: string,
  index: number,
  timestamps: ParagraphTimestamps,
) {
  const metaFile = paragraphMetaFile(documentId, index);
  const existing = await readParagraphMeta(documentId, index);

  await metaFile.write(
    JSON.stringify({
      index,
      text: existing?.text ?? "",
      bytes: existing?.bytes ?? 0,
      createdAt: existing?.createdAt ?? Date.now(),
      ...(existing?.voiceId ? { voiceId: existing.voiceId } : {}),
      words: timestamps.words,
      transcript: timestamps.transcript,
      timestampsAt: Date.now(),
    }),
    { encoding: EncodingType.UTF8 },
  );
}
