import type { DeepgramWord } from "@/preparation/deepgramClient";
import type { TimedWord } from "@/preparation/types";
import { interpolateMissingWords } from "@/preparation/wordMatching";

const STOP_WORDS = new Set([
  "the",
  "and",
  "of",
  "to",
  "a",
  "in",
  "is",
  "it",
  "that",
  "for",
  "on",
  "with",
  "as",
  "was",
  "at",
  "by",
  "an",
  "be",
  "this",
  "from",
  "or",
  "not",
  "but",
  "they",
  "you",
  "he",
  "she",
  "we",
  "i",
]);

function normalizeWord(value: string) {
  return value
    .toLowerCase()
    .replace(/^[^a-z0-9]+/, "")
    .replace(/[^a-z0-9]+$/, "");
}

export function alignTranscriptToText(
  text: string,
  transcript: DeepgramWord[],
): TimedWord[] {
  const tokens = text.match(/\S+/g) ?? [];

  if (tokens.length === 0 || transcript.length === 0) {
    return [];
  }

  const source = tokens.map(normalizeWord);
  const target = transcript.map((word) => normalizeWord(word.word));
  const matched: (number | null)[] = new Array(tokens.length).fill(null);
  const windowSize = 160;
  let cursor = 0;

  for (let index = 0; index < source.length; index += 1) {
    if (matched[index] !== null) {
      continue;
    }

    const first = source[index];

    if (!first) {
      continue;
    }

    const second = source[index + 1] ?? "";
    const third = source[index + 2] ?? "";
    let found = -1;

    if (second && third) {
      const limit = Math.min(target.length - 2, cursor + windowSize);

      for (let probe = cursor; probe < limit; probe += 1) {
        if (
          target[probe] === first &&
          target[probe + 1] === second &&
          target[probe + 2] === third
        ) {
          found = probe;
          break;
        }
      }
    }

    if (found < 0 && second) {
      const limit = Math.min(target.length - 1, cursor + windowSize);

      for (let probe = cursor; probe < limit; probe += 1) {
        if (target[probe] === first && target[probe + 1] === second) {
          found = probe;
          break;
        }
      }
    }

    if (found < 0 && first.length > 3 && !STOP_WORDS.has(first)) {
      const limit = Math.min(target.length, cursor + windowSize);

      for (let probe = cursor; probe < limit; probe += 1) {
        if (target[probe] === first) {
          found = probe;
          break;
        }
      }
    }

    if (found < 0) {
      continue;
    }

    matched[index] = found;
    let advance = 1;

    if (second && target[found + 1] === second) {
      matched[index + 1] = found + 1;
      advance = 2;

      if (third && target[found + 2] === third) {
        matched[index + 2] = found + 2;
        advance = 3;
      }
    }

    cursor = found + advance;
    index += advance - 1;
  }

  const words: TimedWord[] = tokens.map((text) => ({
    text,
    start: -1,
    end: -1,
  }));

  matched.forEach((targetIndex, sourceIndex) => {
    if (targetIndex === null) {
      return;
    }

    const word = transcript[targetIndex];

    if (word) {
      words[sourceIndex] = {
        text: tokens[sourceIndex],
        start: word.start,
        end: Math.max(word.end, word.start),
      };
    }
  });

  return interpolateMissingWords(words);
}

export function activeWordIndex(words: TimedWord[], time: number) {
  let low = 0;
  let high = words.length - 1;
  let active = -1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);

    if (words[middle].start <= time + 0.01) {
      active = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return active;
}
