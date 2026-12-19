import { requestRecordingPermissionsAsync } from "expo-audio";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import type { StoredDocument } from "@/documents/types";
import type { NarrationParagraph } from "@/preparation/paragraphs";
import type { AgentAudioEngineHandle } from "./AgentAudioWebView";
import {
  chunkDocument,
  formatPassages,
  searchDocument,
  type DocumentChunk,
} from "./retrieval";
import {
  buildVoiceAgentSettings,
  CONTINUE_READING_FUNCTION,
  SEARCH_DOCUMENT_FUNCTION,
  VOICE_AGENT_URL,
  type AgentDocumentContext,
} from "./voiceAgent";

export type VoiceConversationStatus =
  "idle" | "connecting" | "listening" | "error";

export type VoiceConversationPhase = "listening" | "thinking" | "speaking";

type AgentFunctionCall = {
  id: string;
  name: string;
  arguments: string;
  client_side: boolean;
};

type AgentMessage = {
  type?: string;
  message?: string;
  role?: string;
  content?: string;
  functions?: AgentFunctionCall[];
};

export type ConversationMessage = {
  role: "user" | "agent";
  text: string;
};

type UseVoiceConversationOptions = {
  document: StoredDocument;
  paragraphs: NarrationParagraph[];
  context: AgentDocumentContext;
  apiKey: string;
  voiceId: string;
  audioEngineRef: RefObject<AgentAudioEngineHandle | null>;
  onListeningChange: (listening: boolean) => void;
};

export type VoiceConversation = {
  status: VoiceConversationStatus;
  phase: VoiceConversationPhase;
  active: boolean;
  error: string | null;
  messages: ConversationMessage[];
  muted: boolean;
  startedAt: number | null;
  start: () => Promise<void>;
  stop: () => void;
  toggleMute: () => void;
  interrupt: () => void;
  sendText: (text: string) => void;
  sendMicAudio: (bytes: Uint8Array) => void;
  reportMicError: (message: string) => void;
};

// Set this to true to stop sending microphone audio while the agent speaks.
// With WebView echo cancellation, barge-in can stay on.
const MUTE_MIC_WHILE_AGENT_SPEAKS = false;
const MIC_SAMPLE_RATE = 16000;

export function useVoiceConversation(
  options: UseVoiceConversationOptions,
): VoiceConversation {
  const [status, setStatus] = useState<VoiceConversationStatus>("idle");
  const [phase, setPhase] = useState<VoiceConversationPhase>("listening");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [muted, setMuted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const mutedRef = useRef(false);
  const optionsRef = useRef(options);
  const socketRef = useRef<WebSocket | null>(null);
  const settingsAppliedRef = useRef(false);
  const agentSpeakingRef = useRef(false);
  const chunksRef = useRef<DocumentChunk[]>([]);
  const listeningNotifiedRef = useRef(false);
  const { paragraphs } = options;

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    chunksRef.current = chunkDocument(paragraphs);
  }, [paragraphs]);

  const notifyListening = useCallback((listening: boolean) => {
    if (listeningNotifiedRef.current === listening) {
      return;
    }

    listeningNotifiedRef.current = listening;
    optionsRef.current.onListeningChange(listening);
  }, []);

  const sendMicAudio = useCallback((bytes: Uint8Array) => {
    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !settingsAppliedRef.current ||
      mutedRef.current
    ) {
      return;
    }

    if (MUTE_MIC_WHILE_AGENT_SPEAKS && agentSpeakingRef.current) {
      return;
    }

    socket.send(bytes);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
  }, []);

  const interrupt = useCallback(() => {
    optionsRef.current.audioEngineRef.current?.stop();
    agentSpeakingRef.current = false;
  }, []);

  const sendText = useCallback((text: string) => {
    const socket = socketRef.current;
    const content = text.trim();

    if (!socket || socket.readyState !== WebSocket.OPEN || !content) {
      return;
    }

    socket.send(JSON.stringify({ type: "InjectUserMessage", content }));
  }, []);

  const stop = useCallback(() => {
    settingsAppliedRef.current = false;
    agentSpeakingRef.current = false;
    optionsRef.current.audioEngineRef.current?.stop();
    optionsRef.current.audioEngineRef.current?.stopMic();
    const socket = socketRef.current;
    socketRef.current = null;

    if (socket) {
      try {
        socket.close();
      } catch {
        // The socket may already be closed.
      }
    }

    setStatus("idle");
    setStartedAt(null);
    notifyListening(false);
  }, [notifyListening]);

  const fail = useCallback(
    (message: string) => {
      setError(message);
      setStatus("error");
      stop();
    },
    [stop],
  );

  const handleFunctionCalls = useCallback(
    async (functions: AgentFunctionCall[]) => {
      for (const call of functions) {
        if (!call.client_side) {
          continue;
        }

        const socket = socketRef.current;

        if (!socket) {
          continue;
        }

        if (call.name === CONTINUE_READING_FUNCTION) {
          socket.send(
            JSON.stringify({
              type: "FunctionCallResponse",
              id: call.id,
              name: call.name,
              content: "ok",
            }),
          );
          setTimeout(() => stop(), 600);
          continue;
        }

        let content = "The function is not available in this app.";

        if (call.name === SEARCH_DOCUMENT_FUNCTION) {
          let query = "";

          try {
            const args: unknown = JSON.parse(call.arguments);

            if (args && typeof args === "object" && "query" in args) {
              query = String((args as Record<string, unknown>).query ?? "");
            }
          } catch {
            // An empty query returns no passages.
          }

          content = formatPassages(searchDocument(chunksRef.current, query));
        }

        socket.send(
          JSON.stringify({
            type: "FunctionCallResponse",
            id: call.id,
            name: call.name,
            content,
          }),
        );
      }
    },
    [stop],
  );

  const start = useCallback(async () => {
    if (socketRef.current) {
      return;
    }

    const apiKey = optionsRef.current.apiKey.trim();

    if (!apiKey) {
      setError("Add your Deepgram API key in Settings first.");
      setStatus("error");
      return;
    }

    setError(null);
    setStatus("connecting");
    setMessages([]);
    setStartedAt(Date.now());

    const permission = await requestRecordingPermissionsAsync();

    if (!permission.granted) {
      setError("Microphone permission is needed for a voice conversation.");
      setStatus("error");
      return;
    }

    notifyListening(true);

    const Socket = WebSocket as unknown as new (
      url: string,
      protocols?: string[],
      socketOptions?: { headers?: Record<string, string> },
    ) => WebSocket;
    const socket = new Socket(VOICE_AGENT_URL, undefined, {
      headers: { Authorization: `Token ${apiKey}` },
    });
    socket.binaryType = "arraybuffer";
    socketRef.current = socket;

    socket.onmessage = (event) => {
      const data = event.data as unknown;

      if (typeof data !== "string") {
        if (data instanceof ArrayBuffer) {
          agentSpeakingRef.current = true;
          optionsRef.current.audioEngineRef.current?.pushPcm(
            new Uint8Array(data),
          );
          setPhase("speaking");
        }
        return;
      }

      let message: AgentMessage;

      try {
        message = JSON.parse(data) as AgentMessage;
      } catch {
        return;
      }

      if (message.type === "Welcome") {
        socket.send(
          JSON.stringify(
            buildVoiceAgentSettings({
              context: optionsRef.current.context,
              voiceId: optionsRef.current.voiceId,
              sampleRate: MIC_SAMPLE_RATE,
            }),
          ),
        );
        return;
      }

      if (message.type === "SettingsApplied") {
        settingsAppliedRef.current = true;
        setStatus("listening");
        setPhase("listening");
        optionsRef.current.audioEngineRef.current?.startMic();
        return;
      }

      if (message.type === "UserStartedSpeaking") {
        agentSpeakingRef.current = false;
        optionsRef.current.audioEngineRef.current?.stop();
        setPhase("listening");
        return;
      }

      if (message.type === "ConversationText") {
        const content =
          typeof message.content === "string" ? message.content.trim() : "";

        if (content) {
          setMessages((current) => [
            ...current,
            {
              role: message.role === "user" ? "user" : "agent",
              text: content,
            },
          ]);
        }
        return;
      }

      if (message.type === "AgentThinking") {
        setPhase("thinking");
        return;
      }

      if (message.type === "AgentAudioDone") {
        agentSpeakingRef.current = false;
        setPhase("listening");
        return;
      }

      if (message.type === "FunctionCallRequest") {
        void handleFunctionCalls(message.functions ?? []);
        return;
      }

      if (message.type === "Error") {
        fail(message.message || "The voice agent reported an error.");
      }
    };

    socket.onerror = () => {
      fail(
        "The voice conversation could not connect. Check the internet connection and the Deepgram API key.",
      );
    };

    socket.onclose = () => {
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [fail, handleFunctionCalls, notifyListening]);

  useEffect(() => {
    return () => {
      const socket = socketRef.current;
      socketRef.current = null;

      if (socket) {
        try {
          socket.close();
        } catch {
          // The socket may already be closed.
        }
      }

      optionsRef.current.audioEngineRef.current?.stopMic();
    };
  }, []);

  return {
    status,
    phase,
    active: status === "connecting" || status === "listening",
    error,
    messages,
    muted,
    startedAt,
    start,
    stop,
    toggleMute,
    interrupt,
    sendText,
    sendMicAudio,
    reportMicError: fail,
  };
}
