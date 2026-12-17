import type { DeepgramWord } from "@/preparation/deepgramClient";
import { isDeepgramWord } from "@/preparation/deepgramClient";

export type TranscriptUtterance = {
  start: number;
  end: number;
  text: string;
};

export type AudiobookTranscript = {
  text: string;
  words: DeepgramWord[];
  utterances: TranscriptUtterance[];
  createdAt: number;
};

type TranscribeAudiobookRequest = {
  apiKey: string;
  file: { bytes: () => Promise<Uint8Array<ArrayBuffer>> };
  signal: AbortSignal;
};

type DeepgramResponse = {
  results?: {
    channels?: {
      alternatives?: {
        transcript?: string;
        words?: DeepgramWord[];
      }[];
    }[];
    utterances?: {
      start?: number;
      end?: number;
      transcript?: string;
    }[];
  };
};

const TRANSCRIBE_URL =
  "https://api.deepgram.com/v1/listen" +
  "?model=nova-3&language=en&smart_format=true&punctuate=true&utterances=true";

export async function transcribeAudiobook({
  apiKey,
  file,
  signal,
}: TranscribeAudiobookRequest): Promise<AudiobookTranscript> {
  const key = apiKey.trim();

  if (!key) {
    throw new Error("Add your Deepgram API key in Settings first.");
  }

  const bytes = await file.bytes();
  const response = await fetch(TRANSCRIBE_URL, {
    method: "POST",
    headers: {
      Authorization: `Token ${key}`,
      "Content-Type": "audio/mp4",
    },
    body: bytes,
    signal,
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Deepgram rejected the API key. Check the key in Settings.",
      );
    }

    if (response.status === 402 || response.status === 413 || response.status === 429) {
      throw new Error(
        `Deepgram refused the request with status ${response.status}. Check your plan or the file size.`,
      );
    }

    let detail = "";

    try {
      detail = (await response.text()).slice(0, 300);
    } catch {
      // The status code is enough when the body cannot be read.
    }

    throw new Error(
      `Deepgram returned status ${response.status}${
        detail ? `: ${detail}` : "."
      }`,
    );
  }

  const body = (await response.json()) as DeepgramResponse;
  const alternative = body.results?.channels?.[0]?.alternatives?.[0];
  const words = (alternative?.words ?? []).filter(isDeepgramWord);
  const utterances = (body.results?.utterances ?? [])
    .map((utterance) => ({
      start: typeof utterance.start === "number" ? utterance.start : 0,
      end: typeof utterance.end === "number" ? utterance.end : 0,
      text:
        typeof utterance.transcript === "string"
          ? utterance.transcript.trim()
          : "",
    }))
    .filter((utterance) => utterance.text.length > 0);

  if (words.length === 0) {
    throw new Error(
      "Deepgram did not recognize any words in this audiobook. Check the file and try again.",
    );
  }

  return {
    text:
      typeof alternative?.transcript === "string"
        ? alternative.transcript
        : words.map((word) => word.word).join(" "),
    words,
    utterances,
    createdAt: Date.now(),
  };
}
