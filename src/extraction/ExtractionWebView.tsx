import {
  forwardRef,
  useCallback,
  useEffect,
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

import { EXTRACTION_HTML } from "./extractionHtml";
import type {
  ExtractionInput,
  ExtractionProgress,
  ExtractionResult,
} from "./types";

export type ExtractionWebViewHandle = {
  extract: (
    input: ExtractionInput,
    onProgress?: (progress: ExtractionProgress) => void,
  ) => Promise<ExtractionResult>;
};

type PendingRequest = {
  input: ExtractionInput;
  onProgress?: (progress: ExtractionProgress) => void;
  resolve: (result: ExtractionResult) => void;
  reject: (error: Error) => void;
  sent: boolean;
};

const EXTRACTION_BASE_URL = "https://cdn.jsdelivr.net/";

type WebViewInstance = {
  postMessage: (message: string) => void;
  reload: () => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

function parseProgress(message: Record<string, unknown>): ExtractionProgress {
  const page = typeof message.page === "number" ? message.page : 0;
  const totalPages =
    typeof message.totalPages === "number" ? message.totalPages : 0;
  const text =
    typeof message.message === "string" ? message.message : "Extracting";
  const rawPercent =
    typeof message.percent === "number" ? message.percent : 0;
  const percent = Math.max(0, Math.min(100, Math.round(rawPercent)));

  return { page, totalPages, message: text, percent };
}

export const ExtractionWebView = forwardRef<ExtractionWebViewHandle>(
  function ExtractionWebView(_props, ref) {
    const webViewRef = useRef<WebViewInstance>(null);
    const readyRef = useRef(false);
    const loadErrorRef = useRef<string | null>(null);
    const activeRequestRef = useRef<PendingRequest | null>(null);
    const loadCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );

    const clearLoadCheck = useCallback(() => {
      if (loadCheckTimerRef.current) {
        clearTimeout(loadCheckTimerRef.current);
        loadCheckTimerRef.current = null;
      }
    }, []);

    useEffect(() => clearLoadCheck, [clearLoadCheck]);

    const sendExtraction = useCallback((input: ExtractionInput) => {
      webViewRef.current?.postMessage(
        JSON.stringify({
          type: "extract",
          requestId: input.requestId,
          base64: input.base64,
          fileName: input.fileName,
        }),
      );
    }, []);

    const rejectActiveRequest = useCallback((message: string) => {
      const request = activeRequestRef.current;

      if (request) {
        activeRequestRef.current = null;
        request.reject(new Error(message));
        return true;
      }

      return false;
    }, []);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        let message: Record<string, unknown>;

        try {
          const parsed = JSON.parse(event.nativeEvent.data);
          if (!parsed || typeof parsed !== "object") {
            return;
          }
          message = parsed as Record<string, unknown>;
        } catch {
          return;
        }

        if (message.type === "ready") {
          clearLoadCheck();
          readyRef.current = true;
          loadErrorRef.current = null;
          const request = activeRequestRef.current;

          if (request && !request.sent) {
            request.sent = true;
            sendExtraction(request.input);
          }
          return;
        }

        if (message.type === "progress") {
          const request = activeRequestRef.current;

          if (request?.sent) {
            request.onProgress?.(parseProgress(message));
          }
          return;
        }

        if (message.type === "complete") {
          const request = activeRequestRef.current;
          const result = message.result as ExtractionResult | undefined;

          if (!request || !result) {
            return;
          }

          activeRequestRef.current = null;
          request.resolve(result);
          return;
        }

        if (message.type === "error") {
          clearLoadCheck();
          const fallback = "Extraction failed. The PDF is kept on the phone.";
          const text =
            typeof message.message === "string" && message.message
              ? message.message
              : fallback;

          if (!rejectActiveRequest(text)) {
            loadErrorRef.current = text;
          }
        }
      },
      [clearLoadCheck, rejectActiveRequest, sendExtraction],
    );

    const handleWebViewError = useCallback(
      (description: string) => {
        const text =
          description ||
          "The extraction page could not load. Check the internet connection and try again.";

        readyRef.current = false;
        loadErrorRef.current = text;
        rejectActiveRequest(text);
      },
      [rejectActiveRequest],
    );

    const handleLoadEnd = useCallback(() => {
      clearLoadCheck();

      if (readyRef.current || loadErrorRef.current) {
        return;
      }

      loadCheckTimerRef.current = setTimeout(() => {
        loadCheckTimerRef.current = null;

        if (readyRef.current || loadErrorRef.current) {
          return;
        }

        handleWebViewError(
          "The extraction tool did not start. Check the internet connection and try again.",
        );
      }, 1500);
    }, [clearLoadCheck, handleWebViewError]);

    useImperativeHandle(
      ref,
      () => ({
        extract(input, onProgress) {
          if (activeRequestRef.current) {
            return Promise.reject(
              new Error("Another extraction is already running."),
            );
          }

          return new Promise<ExtractionResult>((resolve, reject) => {
            const request: PendingRequest = {
              input,
              onProgress,
              resolve,
              reject,
              sent: false,
            };

            activeRequestRef.current = request;

            if (loadErrorRef.current) {
              loadErrorRef.current = null;
              readyRef.current = false;
              webViewRef.current?.reload();
              return;
            }

            if (readyRef.current) {
              request.sent = true;
              sendExtraction(input);
            }
          });
        },
      }),
      [sendExtraction],
    );

    return (
      <WebView
        ref={webViewRef}
        accessibilityElementsHidden
        allowsInlineMediaPlayback={false}
        androidLayerType="software"
        domStorageEnabled
        javaScriptEnabled
        importantForAccessibility="no-hide-descendants"
        onError={(event) => {
          handleWebViewError(
            event.nativeEvent.description ||
              "The extraction page could not load. Check the internet connection and try again.",
          );
        }}
        onLoadEnd={handleLoadEnd}
        onMessage={handleMessage}
        originWhitelist={["*"]}
        pointerEvents="none"
        setSupportMultipleWindows={false}
        source={{ html: EXTRACTION_HTML, baseUrl: EXTRACTION_BASE_URL }}
        containerStyle={styles.container}
        style={styles.webView}
      />
    );
  },
);

const styles = StyleSheet.create({
  // react-native-webview wraps its native view in a container with flex: 1.
  // The wrapper must not take space beside the app root, or the app and the
  // hidden WebView split the screen in half.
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
