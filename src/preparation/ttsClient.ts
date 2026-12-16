export type TtsRequest = {
  serverUrl: string;
  text: string;
  voiceId: string;
  signal: AbortSignal;
};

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

export async function synthesizeParagraph({
  serverUrl,
  text,
  voiceId,
  signal,
}: TtsRequest): Promise<Uint8Array> {
  const baseUrl = normalizeTtsServerUrl(serverUrl);

  if (!baseUrl) {
    throw new Error(
      "Set the laptop TTS server address in Settings before you prepare audio.",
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
      // The status code is enough when the body cannot be read.
    }

    throw new Error(
      `The TTS server returned status ${response.status}${
        detail ? `: ${detail}` : "."
      }`,
    );
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  if (
    bytes.length < 44 ||
    readAscii(bytes, 0, 4) !== "RIFF" ||
    readAscii(bytes, 8, 12) !== "WAVE"
  ) {
    throw new Error("The TTS server did not return a WAV audio file.");
  }

  return bytes;
}
