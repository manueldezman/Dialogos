import { readModelState } from "./modelManager";
import { synthesizeWithPocketTts } from "./pocketTts";

export type TtsRequest = {
  text: string;
  voiceId: string;
  voiceSampleUri?: string | null;
  signal: AbortSignal;
};

export class LocalNarrationError extends Error {
  code: "model_missing" | "voice_missing" | "engine_unavailable";

  constructor(code: "model_missing" | "voice_missing" | "engine_unavailable", message: string) {
    super(message);
    this.code = code;
  }
}

async function synthesizeWithLocalModule(
  request: TtsRequest,
): Promise<Uint8Array | null> {
  try {
    // Optional native module. Not present in Expo Go / before native build.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("react-native").NativeModules?.PocketTts;
    if (!mod?.synthesize) {
      return null;
    }
    const base64 = (await mod.synthesize({
      text: request.text,
      voiceSampleUri: request.voiceSampleUri ?? null,
    })) as string;
    const binary = globalThis.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function synthesizeParagraph(request: TtsRequest): Promise<Uint8Array> {
  const model = await readModelState();
  if (model.kind === "ready") {
    try {
      const wav = await synthesizeWithPocketTts({
        text: request.text,
        voiceSampleUri: request.voiceSampleUri,
      });
      if (wav) {
        return wav;
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "The local narration engine failed.";
      throw new LocalNarrationError("engine_unavailable", message);
    }
  }

  const local = await synthesizeWithLocalModule(request);
  if (local) {
    return local;
  }

  if (model.kind !== "ready") {
    throw new LocalNarrationError(
      "model_missing",
      "The narration model is not downloaded.",
    );
  }

  throw new LocalNarrationError(
    "engine_unavailable",
    "The local narration engine is not available on this phone.",
  );
}
