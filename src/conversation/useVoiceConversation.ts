import {
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioStream,
  type AudioStreamBuffer,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";

import type { StoredDocument } from "@/documents/types";
import type { NarrationParagraph } from "@/preparation/paragraphs";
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
import { pcmToWav } from "./wav";

export type VoiceConversationStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "error";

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

const AGENT_AUDIO_FILE = "dialogos-agent-response.wav";
const AGENT_AUDIO_SAMPLE_RATE = 24000;

export function useVoiceConversation(
  options: UseVoiceConversationOptions,
): VoiceConversation {
  const [status, setStatus] = useState<VoiceConversationStatus>("idle");
  const [phase, setPhase] = useState<VoiceConversationPhase>("listening");
  const [error, setError] = useState<string | null>(null);
  const optionsRef = useRef(options);
  const socketRef = useRef<WebSocket | null>(null);
  const settingsAppliedRef = useRef(false);
  const agentPcmRef = useRef<Uint8Array[]>([]);
  const chunksRef = useRef<DocumentChunk[]>([]);
  const listeningNotifiedRef = useRef(false);
  const agentPlayer = useAudioPlayer();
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
      !settingsAppliedRef.current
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

  const playAgentAudio = useCallback(async () => {
    const chunks = agentPcmRef.current;
    agentPcmRef.current = [];

    if (chunks.length === 0) {
      return;
    }

    try {
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const pcm = new Uint8Array(total);
      let offset = 0;

      for (const chunk of chunks) {
        pcm.set(chunk, offset);
        offset += chunk.length;
      }

      const file = new File(Paths.cache, AGENT_AUDIO_FILE);
      await file.write(pcmToWav(pcm, AGENT_AUDIO_SAMPLE_RATE, 1));
      agentPlayer.replace({ uri: file.uri });
      agentPlayer.play();
    } catch {
      // The conversation continues even if the answer audio cannot play.
    }
  }, [agentPlayer]);

  const stop = useCallback(() => {
    settingsAppliedRef.current = false;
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

    agentPlayer.pause();
    agentPcmRef.current = [];
    setStatus("idle");
    notifyListening(false);
  }, [agentPlayer, notifyListening, stream]);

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
              query = String(
                (args as Record<string, unknown>).query ?? "",
              );
            }
          } catch {
            // An empty query returns no passages.
          }

          content = formatPassages(
            searchDocument(chunksRef.current, query),
          );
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
          agentPcmRef.current.push(new Uint8Array(data));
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
        agentPlayer.pause();
        agentPcmRef.current = [];
        setPhase("listening");
        return;
      }

      if (message.type === "AgentThinking") {
        setPhase("thinking");
        return;
      }

      if (message.type === "AgentAudioDone") {
        setPhase("listening");
        void playAgentAudio();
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
  }, [
    agentPlayer,
    fail,
    handleFunctionCalls,
    notifyListening,
    playAgentAudio,
    stream,
  ]);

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
