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

export type EpubViewerHandle = {
  goToChapter: (index: number) => void;
  setFontScale: (scale: number) => void;
};

type EpubViewerProps = {
  uri: string;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

export const EpubViewer = forwardRef<EpubViewerHandle, EpubViewerProps>(
  function EpubViewer({ uri }, ref) {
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
        goToChapter(index) {
          post(JSON.stringify({ type: "go-to-chapter", index: index + 1 }));
        },
        setFontScale(scale) {
          post(JSON.stringify({ type: "set-font-scale", scale }));
        },
      }),
      [post],
    );

    const handleMessage = useCallback((event: WebViewMessageEvent) => {
      try {
        const parsed: unknown = JSON.parse(event.nativeEvent.data);

        if (
          parsed &&
          typeof parsed === "object" &&
          (parsed as Record<string, unknown>).type === "ready"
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
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        javaScriptEnabled
        onMessage={handleMessage}
        originWhitelist={["*"]}
        source={{ uri }}
        style={styles.webView}
      />
    );
  },
);

const styles = StyleSheet.create({
  webView: {
    flex: 1,
  },
});
