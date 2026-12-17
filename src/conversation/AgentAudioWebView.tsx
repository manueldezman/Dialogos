import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  type ComponentType,
  type Ref,
} from "react";
import { StyleSheet } from "react-native";
import {
  WebView as RawWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview";

import { base64ToBytes, bytesToBase64 } from "./base64";

export type AgentAudioEngineHandle = {
  pushPcm: (bytes: Uint8Array) => void;
  stop: () => void;
  startMic: () => void;
  stopMic: () => void;
};

type AgentAudioWebViewProps = {
  onPcm?: (bytes: Uint8Array) => void;
  onMicError?: (message: string) => void;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

const AGENT_AUDIO_SAMPLE_RATE = 24000;
const MIC_SAMPLE_RATE = 16000;

const AGENT_AUDIO_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script>
      (function () {
        var context = null;
        var nextTime = 0;
        var sources = [];
        var micStream = null;
        var micSource = null;
        var micProcessor = null;
        var micGain = null;

        function ensureContext() {
          if (!context) {
            context = new (window.AudioContext || window.webkitAudioContext)();
            nextTime = context.currentTime;
          }

          if (context.state === "suspended") {
            context.resume();
          }

          return context;
        }

        function base64ToBytes(base64) {
          var binary = atob(base64);
          var bytes = new Uint8Array(binary.length);

          for (var index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
          }

          return bytes;
        }

        function bytesToBase64(bytes) {
          var binary = "";
          var chunk = 0x8000;

          for (var index = 0; index < bytes.length; index += chunk) {
            binary += String.fromCharCode.apply(
              null,
              bytes.subarray(index, index + chunk)
            );
          }

          return btoa(binary);
        }

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function playPcm(base64, sampleRate) {
          var ctx = ensureContext();
          var bytes = base64ToBytes(base64);
          var samples = Math.floor(bytes.length / 2);

          if (samples === 0) {
            return;
          }

          var view = new DataView(bytes.buffer);
          var buffer = ctx.createBuffer(1, samples, sampleRate);
          var channel = buffer.getChannelData(0);

          for (var index = 0; index < samples; index += 1) {
            channel[index] = view.getInt16(index * 2, true) / 32768;
          }

          var source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          var startAt = Math.max(ctx.currentTime, nextTime);
          source.start(startAt);
          nextTime = startAt + buffer.duration;
          sources.push(source);
          source.onended = function () {
            var position = sources.indexOf(source);

            if (position >= 0) {
              sources.splice(position, 1);
            }
          };
        }

        function stopAll() {
          for (var index = 0; index < sources.length; index += 1) {
            try {
              sources[index].stop();
            } catch (error) {
              // The source may have ended already.
            }
          }

          sources = [];

          if (context) {
            nextTime = context.currentTime;
          }
        }

        function startMic() {
          if (micStream) {
            return;
          }

          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            post({
              type: "mic-error",
              message: "This WebView does not support microphone access.",
            });
            return;
          }

          navigator.mediaDevices
            .getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1,
              },
            })
            .then(function (stream) {
              micStream = stream;
              var ctx = ensureContext();
              micSource = ctx.createMediaStreamSource(stream);
              micProcessor = ctx.createScriptProcessor(2048, 1, 1);
              micGain = ctx.createGain();
              micGain.gain.value = 0;
              var ratio = ctx.sampleRate / ${MIC_SAMPLE_RATE};

              micProcessor.onaudioprocess = function (event) {
                if (!micStream) {
                  return;
                }

                var input = event.inputBuffer.getChannelData(0);
                var outputLength = Math.floor(input.length / ratio);
                var pcm = new Int16Array(outputLength);

                for (var index = 0; index < outputLength; index += 1) {
                  var start = Math.floor(index * ratio);
                  var end = Math.min(
                    input.length,
                    Math.floor((index + 1) * ratio)
                  );
                  var sum = 0;

                  for (var sample = start; sample < end; sample += 1) {
                    sum += input[sample];
                  }

                  var value = sum / Math.max(1, end - start);
                  value = Math.max(-1, Math.min(1, value));
                  pcm[index] = value < 0 ? value * 32768 : value * 32767;
                }

                post({
                  type: "pcm",
                  base64: bytesToBase64(new Uint8Array(pcm.buffer)),
                });
              };

              micSource.connect(micProcessor);
              micProcessor.connect(micGain);
              micGain.connect(ctx.destination);
              post({ type: "mic-started" });
            })
            .catch(function (error) {
              post({
                type: "mic-error",
                message: String(
                  error && error.message ? error.message : error
                ),
              });
            });
        }

        function stopMic() {
          if (micProcessor) {
            micProcessor.onaudioprocess = null;
            micProcessor.disconnect();
            micProcessor = null;
          }

          if (micSource) {
            micSource.disconnect();
            micSource = null;
          }

          if (micGain) {
            micGain.disconnect();
            micGain = null;
          }

          if (micStream) {
            micStream.getTracks().forEach(function (track) {
              track.stop();
            });
            micStream = null;
          }
        }

        function handle(event) {
          try {
            var data =
              typeof event.data === "string"
                ? JSON.parse(event.data)
                : event.data;

            if (data.type === "pcm") {
              playPcm(data.base64, data.sampleRate || 24000);
            } else if (data.type === "stop") {
              stopAll();
            } else if (data.type === "start-mic") {
              startMic();
            } else if (data.type === "stop-mic") {
              stopMic();
            }
          } catch (error) {
            // Ignore malformed messages.
          }
        }

        window.addEventListener("message", handle);
        document.addEventListener("message", handle);

        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: "ready" })
          );
        }
      })();
    </script>
  </body>
</html>`;

export const AgentAudioWebView = forwardRef<
  AgentAudioEngineHandle,
  AgentAudioWebViewProps
>(function AgentAudioWebView({ onPcm, onMicError }, ref) {
  const webViewRef = useRef<WebViewInstance>(null);
  const readyRef = useRef(false);
  const queueRef = useRef<string[]>([]);

  const post = useCallback((message: string) => {
    if (readyRef.current && webViewRef.current) {
      webViewRef.current.postMessage(message);
      return;
    }

    queueRef.current.push(message);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      pushPcm(bytes) {
        post(
          JSON.stringify({
            type: "pcm",
            base64: bytesToBase64(bytes),
            sampleRate: AGENT_AUDIO_SAMPLE_RATE,
          }),
        );
      },
      stop() {
        post(JSON.stringify({ type: "stop" }));
      },
      startMic() {
        post(JSON.stringify({ type: "start-mic" }));
      },
      stopMic() {
        post(JSON.stringify({ type: "stop-mic" }));
      },
    }),
    [post],
  );

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const parsed: unknown = JSON.parse(event.nativeEvent.data);

        if (!parsed || typeof parsed !== "object") {
          return;
        }

        const message = parsed as Record<string, unknown>;

        if (message.type === "ready") {
          readyRef.current = true;
          const queued = queueRef.current;
          queueRef.current = [];

          for (const item of queued) {
            webViewRef.current?.postMessage(item);
          }
          return;
        }

        if (message.type === "pcm" && typeof message.base64 === "string") {
          onPcm?.(base64ToBytes(message.base64));
          return;
        }

        if (message.type === "mic-error") {
          onMicError?.(
            typeof message.message === "string" && message.message
              ? message.message
              : "The microphone could not start.",
          );
        }
      } catch {
        // Ignore malformed messages.
      }
    },
    [onMicError, onPcm],
  );

  return (
    <WebView
      ref={webViewRef}
      mediaPlaybackRequiresUserAction={false}
      onMessage={handleMessage}
      originWhitelist={["*"]}
      source={{ html: AGENT_AUDIO_HTML, baseUrl: "https://localhost/" }}
      containerStyle={styles.container}
      style={styles.webView}
    />
  );
});

const styles = StyleSheet.create({
  // The WebView wrapper must stay out of the layout. Its default flex: 1
  // would split the screen with the app content.
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    flex: 0,
    opacity: 0,
    overflow: "hidden",
    zIndex: -1,
  },
  webView: {
    width: 1,
    height: 1,
    flex: 0,
    backgroundColor: "transparent",
  },
});
