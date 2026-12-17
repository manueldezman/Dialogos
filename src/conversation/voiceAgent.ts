export const VOICE_AGENT_URL = "wss://agent.deepgram.com/v1/agent/converse";

export type AgentDocumentContext = {
  title: string;
  sectionTitle: string | null;
  paragraphText: string;
  paragraphIndex: number;
  totalParagraphs: number;
};

type BuildSettingsOptions = {
  context: AgentDocumentContext;
  voiceId: string;
  sampleRate: number;
};

export const SEARCH_DOCUMENT_FUNCTION = "search_document";
export const CONTINUE_READING_FUNCTION = "continue_reading";

function speakConfiguration(voiceId: string) {
  const model = voiceId.trim() || "aura-2-thalia-en";
  const version = model.startsWith("flux-") ? "v2" : "v1";

  return {
    type: "deepgram",
    version,
    model,
  };
}

export function buildVoiceAgentSettings({
  context,
  voiceId,
  sampleRate,
}: BuildSettingsOptions) {
  const prompt = [
    "You are a study assistant for a document that the user is reading and listening to.",
    `Document title: ${context.title}.`,
    context.sectionTitle
      ? `Current section: ${context.sectionTitle}.`
      : null,
    `The user is at paragraph ${context.paragraphIndex} of ${context.totalParagraphs}.`,
    context.paragraphText
      ? `Current paragraph: ${context.paragraphText}`
      : null,
    "Answer in short, clear spoken sentences.",
    "If the answer may come from another part of the document, call search_document with a focused query.",
    "If the user clearly asks to continue reading, call continue_reading.",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    type: "Settings",
    audio: {
      input: {
        encoding: "linear16",
        sample_rate: Math.round(sampleRate),
      },
      output: {
        encoding: "linear16",
        sample_rate: 24000,
        container: "none",
      },
    },
    agent: {
      listen: {
        provider: {
          type: "deepgram",
          model: "nova-3",
          language: "en",
        },
      },
      think: {
        provider: {
          type: "open_ai",
          model: "gpt-4o-mini",
        },
        prompt,
        functions: [
          {
            name: SEARCH_DOCUMENT_FUNCTION,
            description:
              "Search the whole document for passages that match a query. Use it when the answer may be outside the current paragraph.",
            parameters: {
              type: "object",
              properties: {
                query: {
                  type: "string",
                  description:
                    "The words or topic to find in the document.",
                },
              },
              required: ["query"],
            },
          },
          {
            name: CONTINUE_READING_FUNCTION,
            description:
              "End the conversation and continue narrating the document. Call it only when the user clearly asks to continue.",
            parameters: {
              type: "object",
              properties: {},
            },
            defer_until_eot: true,
          },
        ],
      },
      speak: {
        provider: speakConfiguration(voiceId),
      },
      greeting: "Ask me anything about this document.",
    },
  };
}
