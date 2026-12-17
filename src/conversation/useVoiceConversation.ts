import {
  requestRecordingPermissionsAsync,
  useAudioStream,
  type AudioStreamBuffer,
} from "expo-audio";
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
  functions?: AgentFunctionCall[];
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
  start: () => Promise<void>;
  stop: () => void;
};

// The WebView keeps playing for a moment after Deepgram sends the last chunk.
const AGENT_TAIL_MS = 1000;

export function useVoiceConversation(
  options: UseVoiceConversationOptions,
): VoiceConversation {
  const [status, setStatus] = useState<VoiceConversationStatus>("idle");
  const [phase, setPhase] = useState<VoiceConversationPhase>("listening");
  const [error, setError] = useState<string | null>(null);
  const optionsRef = useRef(options);
  const socketRef = useRef<WebSocket | null>(null);
  const settingsAppliedRef = useRef(false);
  const agentSpeakingRef = useRef(false);
  const chunksRef = useRef<DocumentChunk[]>([]);
  const listeningNotifiedRef = useRef(false);
  const tailTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  const handlePcm = useCallback((buffer: AudioStreamBuffer) => {
    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN ||
      !settingsAppliedRef.current ||
      agentSpeakingRef.current
    ) {
      return;
    }

    socket.send(buffer.data);
  }, []);

  const { stream } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: "int16",
    onBuffer: handlePcm,
  });

  const clearTailTimer = useCallback(() => {
    if (tailTimerRef.current) {
      clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    settingsAppliedRef.current = false;
    agentSpeakingRef.current = false;
    clearTailTimer();
    optionsRef.current.audioEngineRef.current?.stop();
    const socket = socketRef.current;
    socketRef.current = null;

    if (socket) {
      try {
        socket.close();
      } catch {
        // The socket may already be closed.
      }
    }

    try {
      stream.stop();
    } catch {
      // The stream may not be running.
    }

    setStatus("idle");
    notifyListening(false);
  }, [clearTailTimer, notifyListening, stream]);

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
          clearTailTimer();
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
        void stream
          .start()
          .then(() => {
            if (socketRef.current !== socket) {
              return;
            }

            socket.send(
              JSON.stringify(
                buildVoiceAgentSettings({
                  context: optionsRef.current.context,
                  voiceId: optionsRef.current.voiceId,
                  sampleRate: stream.sampleRate || 16000,
                }),
              ),
            );
          })
          .catch(() => {
            fail("The microphone could not start.");
          });
        return;
      }

      if (message.type === "SettingsApplied") {
        settingsAppliedRef.current = true;
        setStatus("listening");
        setPhase("listening");
        return;
      }

      if (message.type === "UserStartedSpeaking") {
        clearTailTimer();
        agentSpeakingRef.current = false;
        optionsRef.current.audioEngineRef.current?.stop();
        setPhase("listening");
        return;
      }

      if (message.type === "AgentThinking") {
        setPhase("thinking");
        return;
      }

      if (message.type === "AgentAudioDone") {
        setPhase("listening");
        clearTailTimer();
        tailTimerRef.current = setTimeout(() => {
          tailTimerRef.current = null;
          agentSpeakingRef.current = false;
        }, AGENT_TAIL_MS);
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
  }, [clearTailTimer, fail, handleFunctionCalls, notifyListening, stream]);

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

      try {
        stream.stop();
      } catch {
        // The stream may not be running.
      }
    };
  }, [stream]);

  return {
    status,
    phase,
    active: status === "connecting" || status === "listening",
    error,
    start,
    stop,
  };
}
