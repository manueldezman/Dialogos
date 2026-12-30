export function decodeWavPcm16(bytes: Uint8Array) {
  if (bytes.length < 44) {
    throw new Error("The WAV file is too small.");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset: number) =>
    String.fromCharCode(
      bytes[offset] ?? 0,
      bytes[offset + 1] ?? 0,
      bytes[offset + 2] ?? 0,
      bytes[offset + 3] ?? 0,
    );

  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") {
    throw new Error("The file is not a WAV file.");
  }

  let offset = 12;
  let channels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;

    if (id === "fmt " && size >= 16) {
      const audioFormat = view.getUint16(chunkStart, true);
      channels = view.getUint16(chunkStart + 2, true) || 1;
      sampleRate = view.getUint32(chunkStart + 4, true) || sampleRate;
      bitsPerSample = view.getUint16(chunkStart + 14, true) || 16;
      if (audioFormat !== 1) {
        throw new Error("Only PCM WAV files are supported.");
      }
    } else if (id === "data") {
      dataOffset = chunkStart;
      dataSize = Math.min(size, bytes.length - chunkStart);
      break;
    }

    offset = chunkStart + size + (size % 2);
  }

  if (dataOffset < 0 || dataSize <= 0) {
    throw new Error("The WAV file has no audio data.");
  }
  if (bitsPerSample !== 16) {
    throw new Error("Only 16-bit WAV files are supported.");
  }

  const sampleCount = Math.floor(dataSize / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    samples[i] = view.getInt16(dataOffset + i * 2, true);
  }

  return { samples, sampleRate, channels };
}

export function wavDurationSeconds(bytes: Uint8Array) {
  try {
    const decoded = decodeWavPcm16(bytes);
    const channels = decoded.channels || 1;
    const frames = decoded.samples.length / channels;
    return decoded.sampleRate > 0 ? frames / decoded.sampleRate : 0;
  } catch {
    return 0;
  }
}
