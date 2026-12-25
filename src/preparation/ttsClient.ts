import { readModelState } from "./modelManager";
import { synthesizeWithPocketTts } from "./pocketTts";

export type TtsRequest = {
  serverUrl: string;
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

export function normalizeTtsServerUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;
  return withScheme.replace(/\/+$/, "");
}

function readAscii(bytes: Uint8Array, start: number, end: number) {
  let text = "";
  for (let index = start; index < end && index < bytes.length; index += 1) {
    text += String.fromCharCode(bytes[index]);
  }
  return text;
}

async function synthesizeWithServer({
  serverUrl,
  text,
  voiceId,
  signal,
}: TtsRequest): Promise<Uint8Array> {
  const baseUrl = normalizeTtsServerUrl(serverUrl);
  if (!baseUrl) {
    throw new LocalNarrationError(
      "engine_unavailable",
      "The local narration engine is not available on this phone.",
    );
  }

  const form = new FormData();
  form.append("text", text);
  if (voiceId && voiceId !== "default") {
    form.append("voice_url", voiceId);
  }

  const response = await fetch(`${baseUrl}/tts`, {
    method: "POST",
    body: form,
    signal,
  });

  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.text()).slice(0, 300);
    } catch {
      // ignore
    }
    throw new Error(
      `The narration engine returned status ${response.status}${detail ? `: ${detail}` : "."}`,
    );
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (
    bytes.length < 44 ||
    readAscii(bytes, 0, 4) !== "RIFF" ||
    readAscii(bytes, 8, 12) !== "WAVE"
  ) {
    throw new Error("The narration engine did not return a WAV audio file.");
  }
  return bytes;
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
    if (!request.voiceSampleUri) {
      throw new LocalNarrationError(
        "voice_missing",
        "The voice sample is missing.",
      );
    }
    try {
      const wav = await synthesizeWithPocketTts({
        text: request.text,
        voiceSampleUri: request.voiceSampleUri,
      });
      if (wav) {
        return wav;
      }
    } catch (error) {
      // Fall through to dev fallback when local engine fails.
      const message =
        error instanceof Error && error.message
          ? error.message
          : "The local narration engine failed.";
      const serverUrl =
        request.serverUrl || process.env.EXPO_PUBLIC_POCKET_TTS_URL || "";
      if (!normalizeTtsServerUrl(serverUrl)) {
        throw new LocalNarrationError("engine_unavailable", message);
      }
    }
  }

  const local = await synthesizeWithLocalModule(request);
  if (local) {
    return local;
  }

  // Dev fallback to a configured local server endpoint when present.
  const serverUrl =
    request.serverUrl || process.env.EXPO_PUBLIC_POCKET_TTS_URL || "";
  if (normalizeTtsServerUrl(serverUrl)) {
    return synthesizeWithServer({ ...request, serverUrl });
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
