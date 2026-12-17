import AsyncStorage from "@react-native-async-storage/async-storage";

export type ReadingProgress = {
  paragraphIndex: number;
  time: number;
  updatedAt: number;
};

function storageKey(documentId: string) {
  return `@dialogos/progress/${documentId}`;
}

export async function loadReadingProgress(
  documentId: string,
): Promise<ReadingProgress | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(documentId));

    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const value = parsed as Record<string, unknown>;

    if (
      typeof value.paragraphIndex !== "number" ||
      !Number.isFinite(value.paragraphIndex)
    ) {
      return null;
    }

    return {
      paragraphIndex: Math.max(1, Math.floor(value.paragraphIndex)),
      time:
        typeof value.time === "number" && Number.isFinite(value.time)
          ? Math.max(0, value.time)
          : 0,
      updatedAt:
        typeof value.updatedAt === "number" ? value.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function saveReadingProgress(
  documentId: string,
  progress: ReadingProgress,
) {
  try {
    await AsyncStorage.setItem(
      storageKey(documentId),
      JSON.stringify(progress),
    );
  } catch {
    // Progress is a convenience. Playback continues if it cannot be saved.
  }
}

export async function clearReadingProgress(documentId: string) {
  try {
    await AsyncStorage.removeItem(storageKey(documentId));
  } catch {
    // An orphaned progress record is harmless.
  }
}
