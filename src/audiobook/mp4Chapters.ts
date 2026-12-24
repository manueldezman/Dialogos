import { FileMode, type File } from "expo-file-system";
import { strFromU8 } from "fflate";

export type AudiobookChapter = {
  title: string;
  start: number;
};

type Box = {
  type: string;
  dataStart: number;
  dataEnd: number;
};

const CHAPTER_TIME_SCALE = 10000000;

function viewOf(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function readBoxes(bytes: Uint8Array, start: number, end: number): Box[] {
  const boxes: Box[] = [];
  const view = viewOf(bytes);
  let offset = start;

  while (offset + 8 <= end) {
    let size = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );
    let headerSize = 8;

    if (size === 1) {
      if (offset + 16 > end) {
        break;
      }

      size = Number(view.getBigUint64(offset + 8));
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }

    if (size < headerSize || offset + size > end) {
      break;
    }

    boxes.push({
      type,
      dataStart: offset + headerSize,
      dataEnd: offset + size,
    });
    offset += size;
  }

  return boxes;
}

function findBox(boxes: Box[], type: string) {
  return boxes.find((box) => box.type === type);
}

function parseChplAt(
  bytes: Uint8Array,
  box: Box,
  countOffset: number,
): AudiobookChapter[] | null {
  if (box.dataStart + countOffset + 1 > box.dataEnd) {
    return null;
  }

  const view = viewOf(bytes);
  const count = bytes[box.dataStart + countOffset];
  const chapters: AudiobookChapter[] = [];
  let offset = box.dataStart + countOffset + 1;

  for (let index = 0; index < count; index += 1) {
    if (offset + 9 > box.dataEnd) {
      return null;
    }

    const start = Number(view.getBigUint64(offset)) / CHAPTER_TIME_SCALE;
    offset += 8;
    const titleLength = bytes[offset];
    offset += 1;

    if (offset + titleLength > box.dataEnd) {
      return null;
    }

    const title = strFromU8(
      bytes.subarray(offset, offset + titleLength),
    ).trim();
    offset += titleLength;

    if (chapters.length > 0 && start < chapters[chapters.length - 1].start) {
      return null;
    }

    chapters.push({
      title: title || `Chapter ${chapters.length + 1}`,
      start,
    });
  }

  return chapters.length > 0 ? chapters : null;
}

function parseChpl(bytes: Uint8Array, box: Box): AudiobookChapter[] {
  // Some writers include 4 reserved bytes before the chapter count.
  for (const countOffset of [8, 4]) {
    const chapters = parseChplAt(bytes, box, countOffset);

    if (chapters) {
      return chapters;
    }
  }

  return [];
}

function trackIdOf(bytes: Uint8Array, trak: Box) {
  const children = readBoxes(bytes, trak.dataStart, trak.dataEnd);
  const tkhd = findBox(children, "tkhd");

  if (!tkhd) {
    return 0;
  }

  const view = viewOf(bytes);
  const version = bytes[tkhd.dataStart];

  return view.getUint32(
    version === 1 ? tkhd.dataStart + 20 : tkhd.dataStart + 12,
  );
}

function chapterTrackIds(bytes: Uint8Array, trak: Box) {
  const children = readBoxes(bytes, trak.dataStart, trak.dataEnd);
  const tref = findBox(children, "tref");

  if (!tref) {
    return [];
  }

  const chap = findBox(readBoxes(bytes, tref.dataStart, tref.dataEnd), "chap");

  if (!chap) {
    return [];
  }

  const view = viewOf(bytes);
  const ids: number[] = [];

  for (let offset = chap.dataStart; offset + 4 <= chap.dataEnd; offset += 4) {
    ids.push(view.getUint32(offset));
  }

  return ids;
}

type SampleTable = {
  starts: number[];
  offsets: number[];
  sizes: number[];
};

function parseSampleTable(
  bytes: Uint8Array,
  stbl: Box,
  timescale: number,
): SampleTable | null {
  const children = readBoxes(bytes, stbl.dataStart, stbl.dataEnd);
  const stts = findBox(children, "stts");
  const stsc = findBox(children, "stsc");
  const stsz = findBox(children, "stsz");
  const stco = findBox(children, "stco") ?? findBox(children, "co64");

  if (!stts || !stsc || !stsz || !stco) {
    return null;
  }

  const view = viewOf(bytes);
  const starts: number[] = [];
  let time = 0;
  let timeOffset = stts.dataStart + 4;
  const timingCount = view.getUint32(stts.dataStart);

  for (let index = 0; index < timingCount; index += 1) {
    const count = view.getUint32(timeOffset);
    const delta = view.getUint32(timeOffset + 4);
    timeOffset += 8;

    for (let sample = 0; sample < count; sample += 1) {
      starts.push(time / timescale);
      time += delta;
    }
  }

  const defaultSize = view.getUint32(stsz.dataStart + 4);
  const sampleCount = view.getUint32(stsz.dataStart + 8);
  const sizes: number[] = [];

  if (defaultSize > 0) {
    for (let index = 0; index < sampleCount; index += 1) {
      sizes.push(defaultSize);
    }
  } else {
    for (let index = 0; index < sampleCount; index += 1) {
      sizes.push(view.getUint32(stsz.dataStart + 12 + index * 4));
    }
  }

  const chunkCount = view.getUint32(stco.dataStart);
  const chunkOffsets: number[] = [];
  const is64 = stco.type === "co64";

  for (let index = 0; index < chunkCount; index += 1) {
    chunkOffsets.push(
      is64
        ? Number(view.getBigUint64(stco.dataStart + 8 + index * 8))
        : view.getUint32(stco.dataStart + 8 + index * 4),
    );
  }

  const entriesCount = view.getUint32(stsc.dataStart);
  const entries: { firstChunk: number; samplesPerChunk: number }[] = [];

  for (let index = 0; index < entriesCount; index += 1) {
    const offset = stsc.dataStart + 4 + index * 12;
    entries.push({
      firstChunk: view.getUint32(offset),
      samplesPerChunk: view.getUint32(offset + 4),
    });
  }

  const offsets: number[] = [];
  let sampleIndex = 0;

  for (
    let chunk = 1;
    chunk <= chunkCount && sampleIndex < sampleCount;
    chunk += 1
  ) {
    let samplesPerChunk = entries[0]?.samplesPerChunk ?? 1;

    for (const entry of entries) {
      if (entry.firstChunk <= chunk) {
        samplesPerChunk = entry.samplesPerChunk;
      }
    }

    let offset = chunkOffsets[chunk - 1];

    for (
      let within = 0;
      within < samplesPerChunk && sampleIndex < sampleCount;
      within += 1
    ) {
      offsets.push(offset);
      offset += sizes[sampleIndex];
      sampleIndex += 1;
    }
  }

  return { starts, offsets, sizes };
}

type ChapterSample = {
  start: number;
  offset: number;
  size: number;
};

function textFromSample(bytes: Uint8Array) {
  if (bytes.length < 2) {
    return "";
  }

  const length = (bytes[0] << 8) | bytes[1];
  const end = Math.min(2 + length, bytes.length);

  return strFromU8(bytes.subarray(2, end)).trim();
}

function mediaTimescale(moov: Uint8Array, mdia: Box) {
  const mdhd = findBox(readBoxes(moov, mdia.dataStart, mdia.dataEnd), "mdhd");

  if (!mdhd) {
    return 1000;
  }

  const view = viewOf(moov);
  const version = moov[mdhd.dataStart];
  const timescale = view.getUint32(
    version === 1 ? mdhd.dataStart + 20 : mdhd.dataStart + 12,
  );

  return timescale > 0 ? timescale : 1000;
}

function chapterSamplesFromTrack(
  moov: Uint8Array,
  trackId: number,
): ChapterSample[] {
  const moovChildren = readBoxes(moov, 8, moov.length);
  const trak = moovChildren
    .filter((box) => box.type === "trak")
    .find((box) => trackIdOf(moov, box) === trackId);

  if (!trak) {
    return [];
  }

  const trakChildren = readBoxes(moov, trak.dataStart, trak.dataEnd);
  const mdia = findBox(trakChildren, "mdia");
  const minf = mdia
    ? findBox(readBoxes(moov, mdia.dataStart, mdia.dataEnd), "minf")
    : undefined;
  const stbl = minf
    ? findBox(readBoxes(moov, minf.dataStart, minf.dataEnd), "stbl")
    : undefined;

  if (!mdia || !stbl) {
    return [];
  }

  const table = parseSampleTable(moov, stbl, mediaTimescale(moov, mdia));

  if (!table) {
    return [];
  }

  return table.sizes
    .map((size, index) => ({
      start: table.starts[index] ?? 0,
      offset: table.offsets[index] ?? 0,
      size,
    }))
    .filter((sample) => sample.size > 0 && sample.offset > 0);
}

function parseMoovChpl(moov: Uint8Array): AudiobookChapter[] {
  const udta = findBox(readBoxes(moov, 8, moov.length), "udta");

  if (!udta) {
    return [];
  }

  const chpl = findBox(readBoxes(moov, udta.dataStart, udta.dataEnd), "chpl");
  return chpl ? parseChpl(moov, chpl) : [];
}

function parseMoovSamples(moov: Uint8Array): ChapterSample[] {
  const traks = readBoxes(moov, 8, moov.length).filter(
    (box) => box.type === "trak",
  );
  const trackIds = traks.flatMap((box) => chapterTrackIds(moov, box));

  for (const trackId of trackIds) {
    const samples = chapterSamplesFromTrack(moov, trackId);

    if (samples.length > 0) {
      return samples;
    }
  }

  return [];
}

export type RandomAccessReader = {
  size: number;
  read: (offset: number, length: number) => Promise<Uint8Array>;
};

function parseMvhdDurationSeconds(bytes: Uint8Array, moov: Box) {
  const children = readBoxes(bytes, moov.dataStart, moov.dataEnd);
  const mvhd = findBox(children, "mvhd");
  if (!mvhd) return null;
  const view = viewOf(bytes);
  const version = bytes[mvhd.dataStart];
  if (version === 1) {
    if (mvhd.dataStart + 32 > mvhd.dataEnd) return null;
    const timescale = view.getUint32(mvhd.dataStart + 20);
    const duration = Number(view.getBigUint64(mvhd.dataStart + 24));
    if (!timescale || !Number.isFinite(duration)) return null;
    return duration / timescale;
  }
  if (mvhd.dataStart + 20 > mvhd.dataEnd) return null;
  const timescale = view.getUint32(mvhd.dataStart + 12);
  const duration = view.getUint32(mvhd.dataStart + 16);
  if (!timescale || !duration) return null;
  return duration / timescale;
}

export async function durationSecondsFromReader(
  reader: RandomAccessReader,
): Promise<number | null> {
  const fileSize = reader.size;
  let offset = 0;
  let moov: Uint8Array | null = null;

  while (offset + 8 <= fileSize) {
    const header = await reader.read(offset, 16);
    const view = viewOf(header);
    let size = view.getUint32(0);
    const type = String.fromCharCode(
      header[4],
      header[5],
      header[6],
      header[7],
    );
    let headerSize = 8;

    if (size === 1) {
      size = Number(view.getBigUint64(8));
      headerSize = 16;
    } else if (size === 0) {
      size = fileSize - offset;
    }

    if (size < headerSize) {
      break;
    }

    if (type === "moov") {
      moov = await reader.read(offset, size);
      break;
    }

    offset += size;
  }

  if (!moov) {
    return null;
  }

  return parseMvhdDurationSeconds(moov, {
    type: "moov",
    dataStart: 8,
    dataEnd: moov.length,
  });
}

export async function chaptersFromReader(
  reader: RandomAccessReader,
): Promise<AudiobookChapter[]> {
  const fileSize = reader.size;
  let offset = 0;
  let moov: Uint8Array | null = null;

  while (offset + 8 <= fileSize) {
    const header = await reader.read(offset, 16);
    const view = viewOf(header);
    let size = view.getUint32(0);
    const type = String.fromCharCode(
      header[4],
      header[5],
      header[6],
      header[7],
    );
    let headerSize = 8;

    if (size === 1) {
      size = Number(view.getBigUint64(8));
      headerSize = 16;
    } else if (size === 0) {
      size = fileSize - offset;
    }

    if (size < headerSize) {
      break;
    }

    if (type === "moov") {
      moov = await reader.read(offset, size);
      break;
    }

    offset += size;
  }

  if (!moov) {
    return [];
  }

  const chplChapters = parseMoovChpl(moov);

  if (chplChapters.length > 0) {
    return chplChapters;
  }

  const chapters: AudiobookChapter[] = [];

  for (const sample of parseMoovSamples(moov)) {
    const bytes = await reader.read(sample.offset, sample.size);
    const title = textFromSample(bytes);

    if (title) {
      chapters.push({ title, start: sample.start });
    }
  }

  return chapters.filter(
    (chapter, index) =>
      chapters.findIndex(
        (other) =>
          other.title === chapter.title && other.start === chapter.start,
      ) === index,
  );
}

export async function readAudiobookDurationSeconds(
  file: File,
): Promise<number | null> {
  const handle = file.open(FileMode.ReadOnly);

  try {
    return await durationSecondsFromReader({
      size: handle.size ?? 0,
      read: async (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    });
  } finally {
    handle.close();
  }
}

export async function readAudiobookChapters(
  file: File,
): Promise<AudiobookChapter[]> {
  const handle = file.open(FileMode.ReadOnly);

  try {
    return await chaptersFromReader({
      size: handle.size ?? 0,
      read: async (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    });
  } finally {
    handle.close();
  }
}
