export type ExplainLevel = "normal" | "simpler" | "deeper";

export type ExplainRequest = {
  serverUrl: string;
  apiKey: string;
  model: string;
  title: string;
  passage: string;
  context: string;
  level: ExplainLevel;
  signal: AbortSignal;
};

type ChatCompletionResponse = {
  choices?: {
    message?: {
      content?: string;
    };
  }[];
};

const LEVEL_INSTRUCTIONS: Record<ExplainLevel, string> = {
  normal:
    "Explain the selected passage in context. Use 2 or 3 short paragraphs. Do not invent facts.",
  simpler:
    "Explain the selected passage again in simpler words, with shorter sentences and no jargon.",
  deeper:
    "Explain the selected passage again in more depth. Cover the ideas behind it and why they matter.",
};

function normalizeServerUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  return withScheme.replace(/\/+$/, "");
}

export async function explainPassage({
  serverUrl,
  apiKey,
  model,
  title,
  passage,
  context,
  level,
  signal,
}: ExplainRequest): Promise<string> {
  const baseUrl = normalizeServerUrl(serverUrl);

  if (!baseUrl) {
    throw new Error("Set the Explain server in Settings first.");
  }

  if (!apiKey.trim()) {
    throw new Error("Add your Explain API key in Settings first.");
  }

  if (!model.trim()) {
    throw new Error("Add an Explain model ID in Settings first.");
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model.trim(),
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "You are a careful study assistant. You explain passages from documents clearly and honestly, and you say when the passage does not contain enough information.",
        },
        {
          role: "user",
          content: [
            `Document title: ${title}`,
            context ? `Surrounding context:\n${context.slice(0, 4000)}` : "",
            `Selected passage:\n"${passage}"`,
            LEVEL_INSTRUCTIONS[level],
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    let detail = "";

    try {
      detail = (await response.text()).slice(0, 300);
    } catch {
      // The status code is enough when the body cannot be read.
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "The Explain server rejected the API key. Check it in Settings.",
      );
    }

    throw new Error(
      `The Explain server returned status ${response.status}${
        detail ? `: ${detail}` : "."
      }`,
    );
  }

  const body = (await response.json()) as ChatCompletionResponse;
  const content = body.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new Error("The Explain server returned an empty answer. Try again.");
  }

  return content.trim();
}
