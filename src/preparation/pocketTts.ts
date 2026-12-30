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

type ReferenceAudio = { samples: number[]; sampleRate: number };

const MAX_REFERENCE_SECONDS = 10;
const GENERATION_SEEDS = ["42", "1337", "2026"];
const REFERENCE_PAD_BEFORE_SECONDS = 0.15;
const REFERENCE_PAD_AFTER_SECONDS = 0.2;

let cachedEngine: { modelDir: string; engine: TtsEngine } | null = null;
let enginePromise: Promise<{ modelDir: string; engine: TtsEngine }> | null = null;
const referenceCache = new Map<
  string,
  { key: string; promise: Promise<ReferenceAudio> }
>();

function toFilePath(uri: string) {
  if (uri.startsWith("file://")) {
    return decodeURIComponent(uri.replace("file://", ""));
  }
  return uri;
}

function scheduleTimestamp(uri: string) {
  try {
    const file = new File(uri);
    return `${uri}:${file.size ?? 0}:${file.modificationTime ?? 0}`;
  } catch {
    return uri;
  }
}

function trimReferenceAudio(samples: number[], sampleRate: number) {
  const maxSamples = Math.max(1, Math.floor(sampleRate * MAX_REFERENCE_SECONDS));

  if (samples.length <= maxSamples) {
    return samples;
  }

  const frameLength = Math.max(1, Math.round(sampleRate * 0.02));
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }

  if (peak < 0.0001) {
    return samples.slice(0, maxSamples);
  }

  const threshold = Math.max(0.003, peak * 0.04);
  let firstFrame = -1;
  let lastFrame = -1;

  for (let start = 0; start + frameLength <= samples.length; start += frameLength) {
    let sum = 0;
    for (let i = 0; i < frameLength; i += 1) {
      const value = samples[start + i];
      sum += value * value;
    }
    const rms = Math.sqrt(sum / frameLength);

    if (rms >= threshold) {
      if (firstFrame < 0) firstFrame = start;
      lastFrame = start + frameLength;
    }
  }

  if (firstFrame < 0 || lastFrame <= firstFrame) {
    return samples.slice(0, maxSamples);
  }

  const padBefore = Math.round(sampleRate * REFERENCE_PAD_BEFORE_SECONDS);
  const padAfter = Math.round(sampleRate * REFERENCE_PAD_AFTER_SECONDS);
  const sliceStart = Math.max(0, firstFrame - padBefore);
  const sliceEnd = Math.min(samples.length, lastFrame + padAfter);

  if (sliceEnd - sliceStart < Math.floor(sampleRate * 0.5)) {
    return samples.slice(0, maxSamples);
  }

  return samples.slice(
    sliceStart,
    Math.min(sliceEnd, sliceStart + maxSamples),
  );
}

async function readReferenceAudio(uri: string): Promise<ReferenceAudio> {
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
  return {
    samples: trimReferenceAudio(mono, decoded.sampleRate),
    sampleRate: decoded.sampleRate,
  };
}

async function getReferenceAudio(uri: string): Promise<ReferenceAudio> {
  const key = scheduleTimestamp(uri);
  const cached = referenceCache.get(uri);

  if (cached && cached.key === key) {
    return cached.promise;
  }

  const promise = readReferenceAudio(uri);
  referenceCache.set(uri, { key, promise });

  try {
    return await promise;
  } catch (error) {
    if (referenceCache.get(uri)?.promise === promise) {
      referenceCache.delete(uri);
    }
    throw error;
  }
}

function looksDegenerateSpeech(samples: number[], sampleRate: number) {
  if (samples.length === 0 || sampleRate <= 0) {
    return true;
  }

  const durationSeconds = samples.length / sampleRate;
  if (durationSeconds < 0.25) {
    return false;
  }

  const frameLength = Math.max(1, Math.round(sampleRate * 0.25));
  const frameCount = Math.floor(samples.length / frameLength);
  let issueFrames = 0;
  let energySum = 0;

  for (let frame = 0; frame < frameCount; frame += 1) {
    const start = frame * frameLength;
    let sum = 0;
    let crossings = 0;
    let previousSign = 0;

    for (let i = 0; i < frameLength; i += 1) {
      const value = samples[start + i];
      sum += value * value;
      const sign = value >= 0 ? 1 : -1;
      if (i > 0 && sign !== previousSign) {
        crossings += 1;
      }
      previousSign = sign;
    }

    const rms = Math.sqrt(sum / frameLength);
    const zeroCrossingRate = crossings / frameLength / 2;
    energySum += rms;

    if (rms > 0.03 && zeroCrossingRate < 0.018) {
      issueFrames += 1;
    }
  }

  if (energySum / Math.max(1, frameCount) < 0.003) {
    return true;
  }

  return (
    frameCount >= 8 &&
    issueFrames >= 8 &&
    issueFrames / frameCount >= 0.45
  );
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

  let referenceAudio: ReferenceAudio;
  try {
    const voiceUri = options.voiceSampleUri || (await ensureDefaultVoiceUri());
    referenceAudio = await getReferenceAudio(voiceUri);
  } catch {
    const voiceUri = await ensureDefaultVoiceUri();
    referenceAudio = await getReferenceAudio(voiceUri);
  }

  const engine = await getEngine(modelDir);

  for (const seed of GENERATION_SEEDS) {
    const result = await engine.generateSpeech(options.text, {
      referenceAudio,
      numSteps: 5,
      extra: {
        seed,
        max_reference_audio_len: String(MAX_REFERENCE_SECONDS),
      },
    });

    if (!looksDegenerateSpeech(result.samples, result.sampleRate)) {
      return encodeWav16(result.samples, result.sampleRate);
    }
  }

  throw new Error(
    "The narration engine produced an unstable audio result. Try again.",
  );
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
