import type { DeepgramWord } from "./deepgramClient";
import type { TimedWord } from "./types";

function normalizeWord(value: string) {
  return value
    .toLowerCase()
    .replace(/^[^a-z0-9]+/, "")
    .replace(/[^a-z0-9]+$/, "");
}

export function approximateWordTimings(
  paragraphText: string,
  durationSeconds: number,
): TimedWord[] {
  const tokens = paragraphText.match(/\S+/g) ?? [];

  if (tokens.length === 0) {
    return [];
  }

  const weights = tokens.map((token) => Math.max(1, normalizeWord(token).length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const duration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : tokens.length * 0.3;
  const words: TimedWord[] = [];
  let cursor = 0;

  tokens.forEach((text, index) => {
    const span = (weights[index] / totalWeight) * duration;
    const start = cursor;
    const end = index === tokens.length - 1 ? duration : start + span;
    words.push({ text, start, end });
    cursor = end;
  });

  return words;
}

export function matchWordsToTimestamps(
  paragraphText: string,
  recognized: DeepgramWord[],
  durationSeconds = 0,
): TimedWord[] {
  const tokens = paragraphText.match(/\S+/g) ?? [];

  if (tokens.length === 0) {
    return [];
  }

  if (recognized.length === 0) {
    return approximateWordTimings(paragraphText, durationSeconds);
  }

  const source = tokens.map(normalizeWord);
  const target = recognized.map((word) => normalizeWord(word.word));
  const sourceLength = source.length;
  const targetLength = target.length;
  const costs: number[][] = [];

  for (let row = 0; row <= sourceLength; row += 1) {
    costs.push(new Array<number>(targetLength + 1).fill(0));
  }

  for (let row = 1; row <= sourceLength; row += 1) {
    costs[row][0] = row;
  }

  for (let column = 1; column <= targetLength; column += 1) {
    costs[0][column] = column;
  }

  for (let row = 1; row <= sourceLength; row += 1) {
    for (let column = 1; column <= targetLength; column += 1) {
      const substitution =
        costs[row - 1][column - 1] +
        (source[row - 1] === target[column - 1] ? 0 : 1);
      costs[row][column] = Math.min(
        substitution,
        costs[row - 1][column] + 1,
        costs[row][column - 1] + 1,
      );
    }
  }

  const alignment: (number | null)[] = new Array(sourceLength).fill(null);
  let row = sourceLength;
  let column = targetLength;

  while (row > 0 && column > 0) {
    const substitution =
      costs[row - 1][column - 1] +
      (source[row - 1] === target[column - 1] ? 0 : 1);

    if (costs[row][column] === substitution) {
      alignment[row - 1] = column - 1;
      row -= 1;
      column -= 1;
    } else if (costs[row][column] === costs[row - 1][column] + 1) {
      row -= 1;
    } else {
      column -= 1;
    }
  }

  const words: TimedWord[] = tokens.map((text) => ({
    text,
    start: -1,
    end: -1,
  }));

  alignment.forEach((recognizedIndex, sourceIndex) => {
    if (recognizedIndex === null) {
      return;
    }

    const word = recognized[recognizedIndex];

    if (word && Number.isFinite(word.start) && Number.isFinite(word.end)) {
      words[sourceIndex].start = word.start;
      words[sourceIndex].end = Math.max(word.end, word.start);
    }
  });

  return interpolateMissingWords(words);
}

export function interpolateMissingWords(words: TimedWord[]): TimedWord[] {
  let index = 0;

  while (index < words.length) {
    if (words[index].start >= 0) {
      index += 1;
      continue;
    }

    let runEnd = index;

    while (runEnd < words.length && words[runEnd].start < 0) {
      runEnd += 1;
    }

    const previousEnd = index > 0 ? words[index - 1].end : 0;
    const nextStart =
      runEnd < words.length
        ? words[runEnd].start
        : previousEnd + 0.3 * (runEnd - index);
    const span = Math.max(0.05 * (runEnd - index), nextStart - previousEnd);
    const step = span / (runEnd - index);

    for (let offset = index; offset < runEnd; offset += 1) {
      words[offset].start = previousEnd + step * (offset - index);
      words[offset].end = previousEnd + step * (offset - index + 1);
    }

    index = runEnd;
  }

  return words;
}
