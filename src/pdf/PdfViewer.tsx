import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type Ref,
} from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import {
  WebView as RawWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview";

import { colors, spacing } from "@/theme";
import { getPdfEngineAssets } from "./pdfEngine";
import { buildPdfViewerHtml } from "./viewerHtml";

type PdfViewerProps = {
  base64: string;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

export function PdfViewer({ base64 }: PdfViewerProps) {
  const [engineHtml, setEngineHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const webViewRef = useRef<WebViewInstance>(null);

  useEffect(() => {
    let active = true;

    getPdfEngineAssets()
      .then((assets) => {
        if (active) {
          setEngineHtml(buildPdfViewerHtml(assets));
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error && loadError.message
              ? loadError.message
              : "The PDF viewer files could not be loaded.",
          );
        }
      });

    return () => {
      active = false;
    };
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
        webViewRef.current?.postMessage(
          JSON.stringify({ type: "open", base64 }),
        );
        return;
      }

      if (message.type === "error") {
        setError(
          typeof message.message === "string" && message.message
            ? message.message
            : "Dialogos could not open this PDF.",
        );
      }
    },
    [base64],
  );

  const source = useMemo(
    () => (engineHtml ? { html: engineHtml } : null),
    [engineHtml],
  );

  if (error) {
    return (
      <View style={styles.message}>
        <Text style={styles.errorTitle}>Could not open PDF</Text>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (!source) {
    return (
      <View style={styles.message}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.loadingText}>Loading PDF viewer</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        javaScriptEnabled
        onError={(event) => {
          setError(
            event.nativeEvent.description ||
              "Dialogos could not open this PDF.",
          );
        }}
        onMessage={handleMessage}
        originWhitelist={["*"]}
        scalesPageToFit
        setBuiltInZoomControls
        setDisplayZoomControls={false}
        setSupportMultipleWindows={false}
        source={source}
        style={styles.webView}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
  },
  webView: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
  },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  loadingText: {
    fontSize: 14,
    color: colors.muted,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  errorText: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    color: colors.danger,
  },
});
