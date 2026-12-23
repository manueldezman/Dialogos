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

import type { PdfSelection } from "@/pdf/PdfViewer";

export type TextReaderHandle = {
  clearSelection: () => void;
  goToParagraph: (index: number) => void;
  selectParagraph: (index: number) => void;
};

type TextReaderViewProps = {
  html: string;
  transparent?: boolean;
  onSelection?: (selection: PdfSelection) => void;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

export const TextReaderView = forwardRef<TextReaderHandle, TextReaderViewProps>(
  function TextReaderView({ html, transparent = false, onSelection }, ref) {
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
        clearSelection() {
          post(JSON.stringify({ type: "clear-selection" }));
        },
        goToParagraph(index) {
          post(JSON.stringify({ type: "go-to-paragraph", index }));
        },
        selectParagraph(index) {
          post(JSON.stringify({ type: "select-paragraph", index }));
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

          if (message.type === "selection") {
            const text = typeof message.text === "string" ? message.text : "";
            const rects = Array.isArray(message.rects)
              ? message.rects
              : [];

            if (text) {
              onSelection?.({
                text,
                page: 0,
                rects: rects as PdfSelection["rects"],
              });
            }
          }
        } catch {
          // Ignore malformed messages.
        }
      },
      [onSelection],
    );

    return (
      <WebView
        ref={webViewRef}
        androidLayerType={transparent ? "software" : "none"}
        onMessage={handleMessage}
        originWhitelist={["*"]}
        setSupportMultipleWindows={false}
        source={{ html }}
        style={[styles.webView, transparent ? styles.transparent : null]}
      />
    );
  },
);

const styles = StyleSheet.create({
  webView: {
    flex: 1,
  },
  transparent: {
    backgroundColor: "transparent",
  },
});
