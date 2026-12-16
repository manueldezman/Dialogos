import { Directory, EncodingType, File } from "expo-file-system";

import { ensureDocumentDirectory } from "@/documents/files";
import type { NarrationParagraph } from "./paragraphs";

const AUDIO_DIRECTORY = "audio";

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

export function countSavedParagraphs(documentId: string, total: number) {
  let saved = 0;

  for (let index = 1; index <= total; index += 1) {
    const file = paragraphAudioFile(documentId, index);

    if (file.exists && file.size > 0) {
      saved += 1;
    }
  }

  return saved;
}

export async function saveParagraphAudio(
  documentId: string,
  paragraph: NarrationParagraph,
  bytes: Uint8Array,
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
    }),
    { encoding: EncodingType.UTF8 },
  );

  return audioFile.size;
}
