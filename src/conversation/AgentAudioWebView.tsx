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

import { bytesToBase64 } from "./base64";

export type AgentAudioEngineHandle = {
  pushPcm: (bytes: Uint8Array) => void;
  stop: () => void;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

const AGENT_AUDIO_SAMPLE_RATE = 24000;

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

export const AgentAudioWebView = forwardRef<AgentAudioEngineHandle>(
  function AgentAudioWebView(_props, ref) {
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
      }),
      [post],
    );

    const handleMessage = useCallback((event: WebViewMessageEvent) => {
      try {
        const message: unknown = JSON.parse(event.nativeEvent.data);

        if (
          message &&
          typeof message === "object" &&
          (message as Record<string, unknown>).type === "ready"
        ) {
          readyRef.current = true;
          const queued = queueRef.current;
          queueRef.current = [];

          for (const item of queued) {
            webViewRef.current?.postMessage(item);
          }
        }
      } catch {
        // Ignore malformed messages.
      }
    }, []);

    return (
      <WebView
        ref={webViewRef}
        mediaPlaybackRequiresUserAction={false}
        onMessage={handleMessage}
        originWhitelist={["*"]}
        source={{ html: AGENT_AUDIO_HTML }}
        containerStyle={styles.container}
        style={styles.webView}
      />
    );
  },
);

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
