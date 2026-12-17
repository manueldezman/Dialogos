export type DeepgramWord = {
  word: string;
  start: number;
  end: number;
  confidence: number;
};

type TranscribeRequest = {
  apiKey: string;
  bytes: Uint8Array<ArrayBuffer>;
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
  };
};

const DEEPGRAM_LISTEN_URL =
  "https://api.deepgram.com/v1/listen" +
  "?model=nova-3&language=en&smart_format=false&punctuate=false&filler_words=false";

export function isDeepgramWord(value: unknown): value is DeepgramWord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const word = value as Record<string, unknown>;

  return (
    typeof word.word === "string" &&
    typeof word.start === "number" &&
    Number.isFinite(word.start) &&
    typeof word.end === "number" &&
    Number.isFinite(word.end)
  );
}

export async function transcribeParagraph({
  apiKey,
  bytes,
  signal,
}: TranscribeRequest): Promise<DeepgramWord[]> {
  const key = apiKey.trim();

  if (!key) {
    throw new Error(
      "Add your Deepgram API key in Settings before you match words to audio.",
    );
  }

  const response = await fetch(DEEPGRAM_LISTEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Token ${key}`,
      "Content-Type": "audio/wav",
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

    if (response.status === 402 || response.status === 429) {
      throw new Error(
        `Deepgram refused the request with status ${response.status}. Check your plan or quota, then resume.`,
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
  const words =
    body.results?.channels?.[0]?.alternatives?.[0]?.words?.filter(isDeepgramWord) ??
    [];

  if (words.length === 0) {
    throw new Error(
      "Deepgram did not recognize any words in this paragraph. Resume to try again.",
    );
  }

  return words;
}

export function deepgramTranscript(responseWords: DeepgramWord[]): string {
  return responseWords.map((word) => word.word).join(" ");
}
