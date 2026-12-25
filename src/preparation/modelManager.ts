import { Directory, File, Paths } from "expo-file-system";

const MODEL_DIRECTORY = "pocket-tts-model";
const MODEL_ARCHIVE_NAME = "pocket-tts-model.tar.bz2";
const MODEL_META_NAME = "model.json";
const MODEL_EXTRACTED_NAME = "extracted";

export const POCKET_TTS_MODEL_URL =
  "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-pocket-tts-int8-2026-01-26.tar.bz2";

export const DEFAULT_MODEL_BYTES = 92 * 1024 * 1024;

export type ModelState =
  | { kind: "not_downloaded" }
  | {
      kind: "downloading";
      progress: number;
      downloadedBytes: number;
      totalBytes: number;
    }
  | { kind: "ready"; bytes: number }
  | {
      kind: "failed";
      message: string;
      downloadedBytes: number;
      totalBytes: number;
    };

type ModelMeta = {
  bytes: number;
  downloadedAt: number;
};

export function getModelDirectory() {
  return new Directory(Paths.document, MODEL_DIRECTORY);
}

export function getModelExtractedDirectory() {
  return new Directory(getModelDirectory(), MODEL_EXTRACTED_NAME);
}

export function getModelArchiveFile() {
  return new File(getModelDirectory(), MODEL_ARCHIVE_NAME);
}

function getModelMetaFile() {
  return new File(getModelDirectory(), MODEL_META_NAME);
}

async function readMeta(): Promise<ModelMeta | null> {
  try {
    const metaFile = getModelMetaFile();
    if (!metaFile.exists) {
      return null;
    }
    const value = JSON.parse(await metaFile.text()) as unknown;
    if (!value || typeof value !== "object") {
      return null;
    }
    const record = value as Record<string, unknown>;
    if (typeof record.bytes !== "number") {
      return null;
    }
    return {
      bytes: record.bytes,
      downloadedAt:
        typeof record.downloadedAt === "number" ? record.downloadedAt : 0,
    };
  } catch {
    return null;
  }
}

function writeMeta(meta: ModelMeta) {
  const dir = getModelDirectory();
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  getModelMetaFile().write(JSON.stringify(meta));
}

function findModelDir(root: Directory): Directory | null {
  const required = [
    "lm_flow.int8.onnx",
    "lm_main.int8.onnx",
    "encoder.onnx",
    "decoder.int8.onnx",
    "text_conditioner.onnx",
    "vocab.json",
    "token_scores.json",
  ];
  try {
    if (!root.exists) return null;
    const hasAll = (dir: Directory) =>
      required.every((name) => new File(dir, name).exists);
    if (hasAll(root)) return root;
    const items = root.list();
    for (const item of items) {
      if (item instanceof Directory && hasAll(item)) {
        return item;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function getReadyModelDirectory(): Promise<string | null> {
  const dir = findModelDir(getModelExtractedDirectory());
  return dir ? dir.uri : null;
}

export async function readModelState(): Promise<ModelState> {
  try {
    const modelDir = await getReadyModelDirectory();
    if (modelDir) {
      const meta = await readMeta();
      return { kind: "ready", bytes: meta?.bytes ?? 0 };
    }
  } catch {
    // fall through
  }
  return { kind: "not_downloaded" };
}

export function removeModel() {
  try {
    const dir = getModelDirectory();
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // ignore
  }
}

export function ensureModelDirectory() {
  const dir = getModelDirectory();
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export async function markModelReady(bytes: number) {
  ensureModelDirectory();
  writeMeta({ bytes, downloadedAt: Date.now() });
}

export function formatModelBytes(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${Math.round(bytes / (1024 * 1024))} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export type DownloadProgress = {
  downloadedBytes: number;
  totalBytes: number;
  progress: number;
};

export async function downloadModel(
  onProgress: (value: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<ModelState> {
  const url = POCKET_TTS_MODEL_URL;
  ensureModelDirectory();
  const archive = getModelArchiveFile();
  const extracted = getModelExtractedDirectory();

  try {
    if (archive.exists) archive.delete();
  } catch {}
  try {
    if (extracted.exists) extracted.delete();
  } catch {}

  try {
    const legacy = await import("expo-file-system/legacy");
    const total = DEFAULT_MODEL_BYTES;
    const resumable = legacy.createDownloadResumable(
      url,
      archive.uri,
      {},
      (progress) => {
        const downloadedBytes = progress.totalBytesWritten ?? 0;
        const totalBytes =
          progress.totalBytesExpectedToWrite > 0
            ? progress.totalBytesExpectedToWrite
            : total;
        onProgress({
          downloadedBytes,
          totalBytes,
          progress:
            totalBytes > 0 ? Math.min(1, downloadedBytes / totalBytes) : 0,
        });
      },
    );

    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          void resumable.pauseAsync().catch(() => undefined);
        },
        { once: true },
      );
    }

    const result = await resumable.downloadAsync();
    if (signal?.aborted) {
      try {
        if (archive.exists) archive.delete();
      } catch {}
      return { kind: "not_downloaded" };
    }
    if (!result?.uri) {
      throw new Error("The download could not finish.");
    }

    const downloaded = archive.exists ? archive.size ?? 0 : 0;

    extracted.create({ intermediates: true, idempotent: true });

    const { extractArchive } = await import(
      "react-native-sherpa-onnx/extraction"
    );

    const extractResult = await extractArchive(
      {
        modelId: "pocket-tts",
        archivePath: archive.uri.replace("file://", ""),
        format: "tar.bz2",
        fileSize: downloaded,
      },
      extracted.uri.replace("file://", ""),
      { force: true },
    );

    if (!extractResult.success) {
      const reason =
        "reason" in extractResult && extractResult.reason
          ? extractResult.reason
          : "The model archive could not be extracted.";
      throw new Error(reason);
    }

    try {
      if (archive.exists) archive.delete();
    } catch {}

    const modelDir = await getReadyModelDirectory();
    if (!modelDir) {
      throw new Error("The model files were not found after extraction.");
    }

    await markModelReady(downloaded);
    return { kind: "ready", bytes: downloaded };
  } catch (error) {
    try {
      if (archive.exists) archive.delete();
    } catch {}
    try {
      if (extracted.exists) extracted.delete();
    } catch {}

    if (signal?.aborted) {
      return { kind: "not_downloaded" };
    }

    return {
      kind: "failed",
      message:
        error instanceof Error && error.message
          ? error.message
          : "The download could not finish.",
      downloadedBytes: 0,
      totalBytes: DEFAULT_MODEL_BYTES,
    };
  }
}
