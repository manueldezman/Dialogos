import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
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

import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { getPdfEngineAssets } from "./pdfEngine";
import { buildPdfViewerHtml } from "./viewerHtml";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

export type PdfSelectionRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PdfSelection = {
  text: string;
  page: number;
  rects: PdfSelectionRect[];
};

export type PdfOutlineItem = {
  title: string;
  page: number;
  level: number;
};

export type PdfViewerHandle = {
  goToPage: (page: number) => void;
  focusSelection: (page: number, rects: PdfSelectionRect[]) => void;
  clearFocus: () => void;
  clearSelection: () => void;
};

type PdfViewerProps = {
  base64: string;
  onSelection?: (selection: PdfSelection) => void;
  onOutline?: (items: PdfOutlineItem[]) => void;
  onPage?: (page: number, totalPages: number) => void;
};

type WebViewInstance = {
  postMessage: (message: string) => void;
};

type TypedWebViewProps = WebViewProps & {
  ref?: Ref<WebViewInstance>;
};

const WebView = RawWebView as unknown as ComponentType<TypedWebViewProps>;

export const PdfViewer = forwardRef<PdfViewerHandle, PdfViewerProps>(
  function PdfViewer({ base64, onSelection, onOutline, onPage }, ref) {
    const styles = useThemedStyles(lightStyles, darkStyles);
    const { colors } = useTheme();
    const [engineHtml, setEngineHtml] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const webViewRef = useRef<WebViewInstance>(null);
    const readyRef = useRef(false);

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

    const post = useCallback((message: Record<string, unknown>) => {
      if (!readyRef.current || !webViewRef.current) {
        return;
      }

      webViewRef.current.postMessage(JSON.stringify(message));
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        goToPage(page) {
          post({ type: "go-to-page", page });
        },
        focusSelection(page, rects) {
          post({ type: "focus", page, rects });
        },
        clearFocus() {
          post({ type: "unfocus" });
        },
        clearSelection() {
          post({ type: "clear-selection" });
        },
      }),
      [post],
    );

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
          readyRef.current = true;
          webViewRef.current?.postMessage(
            JSON.stringify({ type: "open", base64 }),
          );
          return;
        }

        if (message.type === "selection") {
          const text = typeof message.text === "string" ? message.text : "";
          const page = typeof message.page === "number" ? message.page : 0;
          const rects = Array.isArray(message.rects)
            ? (message.rects as PdfSelectionRect[])
            : [];

          if (text) {
            onSelection?.({ text, page, rects });
          }
          return;
        }

        if (message.type === "page") {
          const page = typeof message.page === "number" ? message.page : 0;
          const totalPages =
            typeof message.totalPages === "number" ? message.totalPages : 0;

          if (page > 0) {
            onPage?.(page, totalPages);
          }
          return;
        }

        if (message.type === "outline") {
          const items = Array.isArray(message.items)
            ? (message.items as PdfOutlineItem[])
            : [];
          onOutline?.(items);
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
      [base64, onOutline, onPage, onSelection],
    );

    const source = useMemo(
      () => (engineHtml ? { html: engineHtml, baseUrl: "https://localhost/" } : null),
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
  },
);

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
    fontFamily: fonts.ui,
    fontSize: 14,
    color: colors.muted,
  },
  errorTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
  },
  errorText: {
    fontFamily: fonts.ui,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    color: colors.danger,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

