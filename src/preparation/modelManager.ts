import { Directory, File, Paths } from "expo-file-system";

const MODEL_DIRECTORY = "pocket-tts-model";
const MODEL_FILE_NAME = "model.bin";
const MODEL_META_NAME = "model.json";

export const DEFAULT_MODEL_BYTES = 184 * 1024 * 1024;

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

export function getModelFile() {
  return new File(getModelDirectory(), MODEL_FILE_NAME);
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

export async function readModelState(): Promise<ModelState> {
  try {
    const file = getModelFile();
    if (file.exists) {
      const meta = await readMeta();
      return { kind: "ready", bytes: meta?.bytes ?? file.size ?? 0 };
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
  url: string,
  onProgress: (value: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<ModelState> {
  if (!url) {
    return {
      kind: "failed",
      message: "The model download address is missing.",
      downloadedBytes: 0,
      totalBytes: DEFAULT_MODEL_BYTES,
    };
  }

  ensureModelDirectory();
  const target = getModelFile();
  const temp = new File(getModelDirectory(), `${MODEL_FILE_NAME}.download`);

  try {
    if (temp.exists) {
      temp.delete();
    }
  } catch {
    // ignore
  }

  try {
    const response = await fetch(url, { signal });
    if (!response.ok || !response.body) {
      throw new Error(`The download failed with status ${response.status}.`);
    }

    const total = Number(response.headers.get("content-length") || 0) || DEFAULT_MODEL_BYTES;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let downloaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        chunks.push(value);
        downloaded += value.byteLength;
        onProgress({
          downloadedBytes: downloaded,
          totalBytes: total,
          progress: total > 0 ? Math.min(1, downloaded / total) : 0,
        });
      }
    }

    const merged = new Uint8Array(downloaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    temp.write(merged);

    try {
      if (target.exists) {
        target.delete();
      }
    } catch {
      // ignore
    }
    temp.move(target);
    await markModelReady(downloaded);

    return { kind: "ready", bytes: downloaded };
  } catch (error) {
    try {
      if (temp.exists) {
        temp.delete();
      }
    } catch {
      // ignore
    }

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
