import { File } from "expo-file-system";

import { decodeWavPcm16 } from "@/documents/decodeWavPcm16";
import { ensureDefaultVoiceUri } from "./defaultVoice";
import { getReadyModelDirectory } from "./modelManager";

type TtsEngine = {
  generateSpeech(
    text: string,
    options?: {
      referenceAudio?: { samples: number[]; sampleRate: number };
      numSteps?: number;
      extra?: Record<string, string>;
    },
  ): Promise<{ samples: number[]; sampleRate: number }>;
  destroy(): Promise<void>;
};

let cachedEngine: { modelDir: string; engine: TtsEngine } | null = null;
let enginePromise: Promise<{ modelDir: string; engine: TtsEngine }> | null = null;

function toFilePath(uri: string) {
  if (uri.startsWith("file://")) {
    return decodeURIComponent(uri.replace("file://", ""));
  }
  return uri;
}

async function readReferenceAudio(uri: string) {
  const file = new File(uri);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoded = decodeWavPcm16(bytes);
  const channels = decoded.channels || 1;
  const frameCount = Math.floor(decoded.samples.length / channels);
  const mono = new Array<number>(frameCount);
  for (let i = 0; i < frameCount; i += 1) {
    let sum = 0;
    for (let c = 0; c < channels; c += 1) {
      sum += decoded.samples[i * channels + c] / 32768;
    }
    mono[i] = Math.max(-1, Math.min(1, sum / channels));
  }
  return { samples: mono, sampleRate: decoded.sampleRate };
}

function writeString(view: DataView, offset: number, value: string) {
  for (let i = 0; i < value.length; i += 1) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

function encodeWav16(samples: number[], sampleRate: number) {
  const pcmLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + pcmLength);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + pcmLength, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, pcmLength, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

async function getEngine(modelDir: string) {
  if (cachedEngine?.modelDir === modelDir) {
    return cachedEngine.engine;
  }
  if (enginePromise) {
    const current = await enginePromise;
    if (current.modelDir === modelDir) return current.engine;
  }

  enginePromise = (async () => {
    if (cachedEngine) {
      try {
        await cachedEngine.engine.destroy();
      } catch {
        // ignore
      }
      cachedEngine = null;
    }

    const { createTTS } = await import("react-native-sherpa-onnx/tts");
    const dir = toFilePath(modelDir);
    const engine = (await createTTS({
      modelPath: { type: "file", path: dir },
      modelType: "pocket",
      numThreads: 2,
      debug: false,
      provider: "cpu",
    })) as unknown as TtsEngine;

    cachedEngine = { modelDir, engine };
    return cachedEngine;
  })();

  try {
    const result = await enginePromise;
    return result.engine;
  } finally {
    enginePromise = null;
  }
}

export async function synthesizeWithPocketTts(options: {
  text: string;
  voiceSampleUri?: string | null;
}): Promise<Uint8Array | null> {
  const modelDir = await getReadyModelDirectory();
  if (!modelDir) {
    return null;
  }

  let referenceAudio: { samples: number[]; sampleRate: number };
  try {
    const voiceUri = options.voiceSampleUri || (await ensureDefaultVoiceUri());
    referenceAudio = await readReferenceAudio(voiceUri);
  } catch {
    const voiceUri = await ensureDefaultVoiceUri();
    referenceAudio = await readReferenceAudio(voiceUri);
  }

  const engine = await getEngine(modelDir);
  const result = await engine.generateSpeech(options.text, {
    referenceAudio,
    numSteps: 5,
  });

  return encodeWav16(result.samples, result.sampleRate);
}

export async function releasePocketTts() {
  if (cachedEngine) {
    try {
      await cachedEngine.engine.destroy();
    } catch {
      // ignore
    }
    cachedEngine = null;
  }
}
