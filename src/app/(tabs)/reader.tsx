import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionButton } from "@/components/ActionButton";
import { AskSheet } from "@/components/AskSheet";
import { SaveNoteSheet } from "@/components/SaveNoteSheet";
import { VoiceOrb } from "@/components/VoiceOrb";
import { Card } from "@/components/Card";
import {
  BookmarkIcon,
  ChevronLeftIcon,
  CloseIcon,
  CopyIcon,
  MoreIcon,
  PlayIcon,
  SectionsIcon,
  ShareIcon,
  SparkleIcon,
  WaveformIcon,
} from "@/components/icons";
import {
  AgentAudioWebView,
  type AgentAudioEngineHandle,
} from "@/conversation/AgentAudioWebView";
import { useVoiceConversation } from "@/conversation/useVoiceConversation";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { readMarkdown, readSourcePdfBase64 } from "@/documents/files";
import { EpubViewer, type EpubViewerHandle } from "@/ebook/EpubViewer";
import { epubReaderFile } from "@/ebook/epub";
import { explainPassage, type ExplainLevel } from "@/explain/explainClient";
import {
  PdfViewer,
  type PdfOutlineItem,
  type PdfSelection,
  type PdfViewerHandle,
} from "@/pdf/PdfViewer";
import {
  splitMarkdownIntoParagraphs,
  type NarrationParagraph,
} from "@/preparation/paragraphs";
import {
  fonts,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type LoadedPdf = {
  documentId: string;
  base64: string | null;
  error: string | null;
};

type ExplainState = {
  open: boolean;
  loading: boolean;
  level: ExplainLevel;
  answer: string | null;
  error: string | null;
};

const CLOSED_EXPLAIN: ExplainState = {
  open: false,
  loading: false,
  level: "normal",
  answer: null,
  error: null,
};

function surroundingContext(
  selectionText: string,
  paragraphs: NarrationParagraph[],
) {
  const needle = selectionText.slice(0, 80).toLowerCase();
  const position = paragraphs.findIndex((paragraph) =>
    paragraph.text.toLowerCase().includes(needle),
  );

  if (position < 0) {
    return "";
  }

  return paragraphs
    .slice(Math.max(0, position - 2), position + 3)
    .map((paragraph) => paragraph.text)
    .join("\n\n");
}

function selectionParagraphIndex(
  selectionText: string,
  paragraphs: NarrationParagraph[],
) {
  const needle = selectionText.slice(0, 80).toLowerCase();
  const position = paragraphs.findIndex((paragraph) =>
    paragraph.text.toLowerCase().includes(needle),
  );

  return position >= 0 ? paragraphs[position].index : 1;
}

export default function ReaderScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{
    documentId?: string | string[];
    page?: string | string[];
  }>();
  const rawDocumentId = params.documentId;
  const documentId = Array.isArray(rawDocumentId)
    ? rawDocumentId[0]
    : rawDocumentId;
  const router = useRouter();
  const { documents, prepareDocumentAudio, activeAudioJob } = useDocuments();
  const { preferences } = usePreferences();
  const document = documentId
    ? documents.find((item) => item.id === documentId)
    : undefined;
  const readyToRead = Boolean(document) && document?.status !== "extracting";
  const isEpub = document?.kind === "epub";
  const isHtml = document?.kind === "html";
  const isText = document?.kind === "text";
  const isAudiobook = document?.kind === "audiobook";
  const isPdfSurface = document?.kind === "pdf";
  const [loaded, setLoaded] = useState<LoadedPdf | null>(null);
  const [paragraphs, setParagraphs] = useState<NarrationParagraph[]>([]);
  const [outline, setOutline] = useState<PdfOutlineItem[]>([]);
  const [selection, setSelection] = useState<PdfSelection | null>(null);
  const [explain, setExplain] = useState<ExplainState>(CLOSED_EXPLAIN);
  const [askOpen, setAskOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [textSheetOpen, setTextSheetOpen] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [currentPage, setCurrentPage] = useState<{
    page: number;
    totalPages: number;
  } | null>(null);
  const [bookmarkPage, setBookmarkPage] = useState<number | null>(null);
  const [listenError, setListenError] = useState<string | null>(null);
  const [saveNoteOpen, setSaveNoteOpen] = useState(false);
  const [epubStyledView, setEpubStyledView] = useState(false);
  const [paragraphLimit, setParagraphLimit] = useState(200);
  const pdfRef = useRef<PdfViewerHandle>(null);
  const bookScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const headingOffsets = useRef<Record<number, number>>({});
  const epubRef = useRef<EpubViewerHandle>(null);
  const explainAbortRef = useRef<AbortController | null>(null);
  const audioEngineRef = useRef<AgentAudioEngineHandle>(null);

  useEffect(() => {
    let active = true;

    if (
      !documentId ||
      !readyToRead ||
      isEpub ||
      isHtml ||
      isText ||
      isAudiobook
    ) {
      return () => {
        active = false;
      };
    }

    readSourcePdfBase64(documentId)
      .then((base64) => {
        if (active) {
          setLoaded({ documentId, base64, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoaded({
            documentId,
            base64: null,
            error:
              error instanceof Error && error.message
                ? error.message
                : "Dialogos could not open the saved PDF.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, isAudiobook, isEpub, isHtml, isText, readyToRead]);

  useEffect(() => {
    let active = true;

    if (!documentId || !readyToRead) {
      return () => {
        active = false;
      };
    }

    readMarkdown(documentId)
      .then((markdown) => {
        if (active) {
          setParagraphs(splitMarkdownIntoParagraphs(markdown));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [documentId, readyToRead]);

  const rawPage = params.page;
  const targetPage = Number(Array.isArray(rawPage) ? rawPage[0] : rawPage);
  const currentLoaded = loaded?.documentId === documentId ? loaded : null;
  const loading = Boolean(readyToRead && documentId && !currentLoaded);
  const base64 = currentLoaded?.base64 ?? null;
  const loadError = currentLoaded?.error ?? null;

  useEffect(() => {
    if (!base64 || !Number.isFinite(targetPage) || targetPage <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      pdfRef.current?.goToPage(targetPage);
    }, 900);

    return () => clearTimeout(timer);
  }, [base64, targetPage]);
  const title = document?.title ?? "Reader";

  const handleListeningChange = useCallback(() => undefined, []);

  const selectionForContext = selection?.text ?? "";
  const conversation = useVoiceConversation({
    document: document ?? {
      id: "",
      kind: "pdf",
      title: "",
      fileName: "",
      status: "markdown_ready",
      createdAt: 0,
      updatedAt: 0,
      lastOpenedAt: null,
      pageCount: null,
      wordCount: null,
      ocrPageCount: null,
      markdownBytes: 0,
      audioParagraphCount: null,
      audioParagraphsReady: null,
      readyParagraphs: null,
      chapters: null,
      companionDocumentId: null,
      errorMessage: null,
    },
    paragraphs,
    context: {
      title,
      sectionTitle: null,
      paragraphText: selectionForContext,
      paragraphIndex: selectionParagraphIndex(selectionForContext, paragraphs),
      totalParagraphs: Math.max(1, paragraphs.length),
    },
    apiKey: preferences.deepgramApiKey,
    voiceId: preferences.conversationVoiceId,
    audioEngineRef,
    onListeningChange: handleListeningChange,
  });

  useEffect(() => {
    let active = true;

    if (!documentId) {
      return () => {
        active = false;
      };
    }

    AsyncStorage.getItem(`@dialogos/bookmark/${documentId}`)
      .then((value) => {
        if (!active) {
          return;
        }

        const parsed = value ? Number(value) : NaN;
        setBookmarkPage(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [documentId]);

  async function toggleBookmark() {
    if (!documentId || !currentPage) {
      return;
    }

    if (bookmarkPage === currentPage.page) {
      setBookmarkPage(null);
      await AsyncStorage.removeItem(`@dialogos/bookmark/${documentId}`);
      return;
    }

    setBookmarkPage(currentPage.page);
    await AsyncStorage.setItem(
      `@dialogos/bookmark/${documentId}`,
      String(currentPage.page),
    );
  }

  function handleSelection(next: PdfSelection) {
    setSelection(next);
    setExplain(CLOSED_EXPLAIN);
    setAskOpen(false);
    setOutlineOpen(false);
  }

  async function handleListen() {
    if (!document) {
      return;
    }

    setListenError(null);

    if ((document.readyParagraphs ?? 0) > 0 || document.kind === "audiobook") {
      router.push("/player");
      return;
    }

    try {
      await prepareDocumentAudio(document.id);
    } catch (error) {
      setListenError(
        error instanceof Error && error.message
          ? error.message
          : "Dialogos could not prepare audio for this document.",
      );
    }
  }

  function closeSelection() {
    setSelection(null);
    setExplain(CLOSED_EXPLAIN);
    pdfRef.current?.clearFocus();
    pdfRef.current?.clearSelection();
  }

  function closeAsk() {
    conversation.stop();
    setAskOpen(false);
  }

  async function handleExplain(level: ExplainLevel) {
    if (!selection) {
      return;
    }

    explainAbortRef.current?.abort();
    const controller = new AbortController();
    explainAbortRef.current = controller;
    setExplain({ open: true, loading: true, level, answer: null, error: null });

    try {
      const answer = await explainPassage({
        serverUrl: preferences.explainServerUrl,
        apiKey: preferences.explainApiKey,
        model: preferences.explainModel,
        title,
        passage: selection.text,
        context: surroundingContext(selection.text, paragraphs),
        level,
        signal: controller.signal,
      });
      setExplain({ open: true, loading: false, level, answer, error: null });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setExplain({
        open: true,
        loading: false,
        level,
        answer: null,
        error:
          error instanceof Error && error.message
            ? error.message
            : "Dialogos could not explain this passage. Try again.",
      });
    }
  }

  async function handleAsk() {
    setExplain(CLOSED_EXPLAIN);
    setAskOpen(true);
    await conversation.start();
  }

  const explainText = explain.answer ?? "";
  const audioTotal = document?.audioParagraphCount ?? 0;
  const audioReady = document?.audioParagraphsReady ?? 0;
  const audioPercent =
    audioTotal > 0 ? Math.round((audioReady / audioTotal) * 100) : 0;
  const contents = isEpub
    ? (document?.chapters ?? []).map((chapter, position) => ({
        title: chapter.title,
        page: position + 1,
        level: 1,
      }))
    : isPdfSurface
      ? outline
      : paragraphs
          .filter((paragraph) => paragraph.headingLevel)
          .map((paragraph) => ({
            title: paragraph.text,
            page: paragraph.index,
            level: paragraph.headingLevel ?? 1,
          }));

  const listenEnabled = Boolean(document) && document?.status !== "extracting";
  const preparingThisDocument = activeAudioJob?.documentId === document?.id;
  const showBookPage =
    readyToRead &&
    (isText || isHtml || (isEpub && !epubStyledView)) &&
    !isAudiobook;
  const visibleParagraphs = paragraphs.slice(0, paragraphLimit);

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.topBar}>
        {selection ? (
          <>
            <Text style={styles.selectionPage}>
              {currentPage
                ? `Page ${currentPage.page} / ${currentPage.totalPages}`
                : "Selection"}
            </Text>
            <Pressable
              accessibilityLabel="Clear selection"
              accessibilityRole="button"
              hitSlop={10}
              onPress={closeSelection}
            >
              <CloseIcon color={colors.ink} size={18} />
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              accessibilityLabel="Back to library"
              accessibilityRole="button"
              onPress={() => router.push("/")}
              style={styles.topBarButton}
            >
              <ChevronLeftIcon color={colors.ink} size={18} />
            </Pressable>
            <Text numberOfLines={1} style={styles.topBarTitle}>
              {title}
            </Text>
            {isPdfSurface ? (
              <Pressable
                accessibilityLabel={
                  bookmarkPage !== null ? "Bookmarked" : "Bookmark this page"
                }
                accessibilityRole="button"
                onPress={() => void toggleBookmark()}
                style={styles.topBarButton}
              >
                <BookmarkIcon
                  color={bookmarkPage !== null ? colors.accent : colors.ink}
                  filled={bookmarkPage !== null}
                  size={18}
                />
              </Pressable>
            ) : (
              <View style={styles.topBarButton} />
            )}
          </>
        )}
      </View>

      <View style={[styles.pageArea, showBookPage && styles.pageAreaPaper]}>
        {showBookPage ? (
          <ScrollView
            ref={bookScrollRef}
            contentContainerStyle={styles.bookPage}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.ribbon}>
              <View style={styles.ribbonNotch} />
            </View>
            <Text style={styles.runningHead}>{title}</Text>
            {paragraphs.length === 0 ? (
              <Text style={styles.bookBody}>Loading the text</Text>
            ) : (
              visibleParagraphs.map((paragraph) =>
                paragraph.headingLevel ? (
                  <Text
                    key={paragraph.index}
                    onLayout={(event) => {
                      headingOffsets.current[paragraph.index] =
                        event.nativeEvent.layout.y;
                    }}
                    onLongPress={() =>
                      handleSelection({
                        text: paragraph.text,
                        page: 0,
                        rects: [],
                      })
                    }
                    style={[
                      styles.bookChapter,
                      selection
                        ? selection.text === paragraph.text
                          ? styles.bookSelected
                          : styles.bookDimmed
                        : null,
                    ]}
                  >
                    {paragraph.text}
                  </Text>
                ) : (
                  <Text
                    key={paragraph.index}
                    onLongPress={() =>
                      handleSelection({
                        text: paragraph.text,
                        page: 0,
                        rects: [],
                      })
                    }
                    style={[
                      styles.bookBody,
                      selection
                        ? selection.text === paragraph.text
                          ? styles.bookSelected
                          : styles.bookDimmed
                        : null,
                    ]}
                  >
                    {paragraph.text}
                  </Text>
                ),
              )
            )}
            {paragraphs.length > paragraphLimit ? (
              <View style={styles.bookMore}>
                <ActionButton
                  label="Show more"
                  onPress={() => setParagraphLimit((current) => current + 200)}
                />
              </View>
            ) : null}
            <View style={styles.pageMarker}>
              <Text style={styles.pageMarkerText}>
                {isEpub ? "e" : isHtml ? "h" : "t"}
              </Text>
            </View>
          </ScrollView>
        ) : isEpub && documentId ? (
          <EpubViewer ref={epubRef} uri={epubReaderFile(documentId).uri} />
        ) : isAudiobook ? (
          <View style={styles.messageContent}>
            <Card>
              <Text style={styles.cardTitle}>Audiobook</Text>
              <Text style={styles.cardText}>
                This document is an audiobook. Open the Player tab to listen
                with its chapter markers.
              </Text>
              <Link href="/player" style={styles.link}>
                Go to Player
              </Link>
            </Card>
          </View>
        ) : readyToRead && !loading && !loadError && base64 ? (
          <PdfViewer
            ref={pdfRef}
            base64={base64}
            onOutline={setOutline}
            onPage={(page, totalPages) => setCurrentPage({ page, totalPages })}
            onSelection={handleSelection}
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.messageContent}
            showsVerticalScrollIndicator={false}
          >
            {!documentId ? (
              <Card>
                <Text style={styles.cardTitle}>No document open</Text>
                <Text style={styles.cardText}>
                  Open a document from the Library to read it.
                </Text>
                <Link href="/" style={styles.link}>
                  Go to Library
                </Link>
              </Card>
            ) : null}

            {documentId && !document ? (
              <Card>
                <Text style={styles.cardTitle}>Document not found</Text>
                <Text style={styles.cardText}>
                  This document is no longer in the Library. It may have been
                  deleted.
                </Text>
                <Link href="/" style={styles.link}>
                  Go to Library
                </Link>
              </Card>
            ) : null}

            {document?.status === "extracting" ? (
              <Card>
                <Text style={styles.cardTitle}>Extraction in progress</Text>
                <Text style={styles.cardText}>
                  This document is still being processed. Open Preparation to
                  see the current stage.
                </Text>
                <Link href="/preparation" style={styles.link}>
                  Go to Preparation
                </Link>
              </Card>
            ) : null}

            {readyToRead && loading ? (
              <Card style={styles.loadingCard}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.loadingText}>Loading document</Text>
              </Card>
            ) : null}

            {readyToRead && !loading && loadError ? (
              <Card>
                <Text style={styles.cardTitle}>Could not open document</Text>
                <Text style={styles.cardText}>{loadError}</Text>
                <Link href="/" style={styles.link}>
                  Go to Library
                </Link>
              </Card>
            ) : null}
          </ScrollView>
        )}
      </View>

      <View style={styles.progressRow}>
        <Text style={styles.progressLabel}>
          {isPdfSurface
            ? currentPage
              ? `Page ${currentPage.page} of ${currentPage.totalPages}`
              : "Page"
            : `${paragraphs.length} paragraphs`}
        </Text>
        <Text style={styles.progressLabel}>
          {isPdfSurface
            ? currentPage
              ? `${Math.round(
                  (currentPage.page / Math.max(1, currentPage.totalPages)) *
                    100,
                )}%`
              : ""
            : audioTotal > 0
              ? `${audioPercent}% · ${audioReady} of ${audioTotal}`
              : ""}
        </Text>
      </View>

      <View style={styles.keyRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOutlineOpen(true)}
          style={({ pressed }) => [styles.key, pressed && styles.pressed]}
        >
          <SectionsIcon color={colors.ink} size={14} />
          <Text style={styles.keyLabel}>Contents</Text>
        </Pressable>
        <View style={styles.keyDivider} />
        <Pressable
          accessibilityRole="button"
          disabled={!listenEnabled}
          onPress={() => void handleListen()}
          style={({ pressed }) => [
            styles.key,
            !listenEnabled && styles.keyDisabled,
            pressed && listenEnabled && styles.pressed,
          ]}
        >
          <PlayIcon
            color={listenEnabled ? colors.ink : colors.faint}
            size={14}
          />
          <Text
            style={[styles.keyLabel, !listenEnabled && styles.keyLabelDisabled]}
          >
            {preparingThisDocument ? "Preparing" : "Listen"}
          </Text>
        </Pressable>
      </View>

      {listenError ? <Text style={styles.keyError}>{listenError}</Text> : null}

      <VoiceOrb
        active={conversation.active}
        onPress={() => {
          if (conversation.active) {
            closeAsk();
          } else {
            void handleAsk();
          }
        }}
      />

      {selection ? (
        <View style={styles.selectionCard}>
          <View style={styles.selMetaRow}>
            <View style={styles.selMetaLeft}>
              <View style={styles.selDot} />
              <Text style={styles.selMetaText}>
                {selection.text.split(/\s+/).length} words selected
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Clear selection"
              accessibilityRole="button"
              hitSlop={10}
              onPress={closeSelection}
            >
              <Ionicons color={colors.muted} name="close" size={18} />
            </Pressable>
          </View>
          <View style={styles.selActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleExplain("normal")}
              style={[styles.selTextAction, styles.selExplain]}
            >
              <SparkleIcon color={colors.accent} size={16} />
              <Text style={[styles.selActionLabel, styles.selAccent]}>
                Explain
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleAsk()}
              style={styles.selTextAction}
            >
              <WaveformIcon color={colors.ink} size={16} />
              <Text style={styles.selActionLabel}>Ask</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSaveNoteOpen(true)}
              style={styles.selTextAction}
            >
              <BookmarkIcon color={colors.ink} size={16} />
              <Text style={styles.selActionLabel}>Save</Text>
            </Pressable>
          </View>
          <View style={styles.selSecondaryRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void Clipboard.setStringAsync(selection.text)}
              style={styles.selSmallAction}
            >
              <CopyIcon color={colors.muted} size={13} />
              <Text style={styles.selSmallLabel}>Copy quote</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void Share.share({ message: selection.text })}
              style={styles.selSmallAction}
            >
              <ShareIcon color={colors.muted} size={13} />
              <Text style={styles.selSmallLabel}>Share quote</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {explain.open ? (
        <View style={styles.explainSheet}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeading}>
              <Text style={styles.sheetEyebrow}>Explain · silent</Text>
              <Text style={styles.explainTitle}>In context</Text>
            </View>
            <Pressable
              accessibilityLabel="Close explanation"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setExplain(CLOSED_EXPLAIN)}
            >
              <CloseIcon color={colors.ink} size={18} />
            </Pressable>
          </View>

          <View style={styles.explainQuote}>
            <Text style={styles.explainQuoteText}>“{selection?.text}”</Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.explainScroll}
          >
            {explain.loading ? (
              <View style={styles.explainLoading}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.loadingText}>Thinking</Text>
              </View>
            ) : explain.error ? (
              <Text style={styles.errorText}>{explain.error}</Text>
            ) : (
              <Text style={styles.explainAnswer}>{explainText}</Text>
            )}
          </ScrollView>

          <View style={styles.explainFooter}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleAsk()}
              style={[styles.explainAction, styles.explainActionActive]}
            >
              <WaveformIcon color={colors.accent} size={16} />
              <Text
                style={[styles.explainActionText, styles.explainActionAccent]}
              >
                Ask
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!explainText}
              onPress={() => void Clipboard.setStringAsync(explainText)}
              style={styles.explainAction}
            >
              <CopyIcon color={colors.ink} size={16} />
              <Text style={styles.explainActionText}>Copy</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {askOpen ? (
        <AskSheet
          conversation={conversation}
          onEnd={closeAsk}
          onMinimize={() => setAskOpen(false)}
          pageLabel={selection?.page ? `p.${selection.page}` : null}
          quote={selection?.text ?? null}
        />
      ) : conversation.active ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAskOpen(true)}
          style={styles.livePill}
        >
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>Conversation live</Text>
        </Pressable>
      ) : null}

      {outlineOpen ? (
        <View style={styles.contentsScreen}>
          <View style={styles.contentsTopBar}>
            <Pressable
              accessibilityLabel="Close contents"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setOutlineOpen(false)}
            >
              <CloseIcon color={colors.ink} size={18} />
            </Pressable>
            <Text style={styles.contentsTopTitle}>
              Contents · {contents.length}{" "}
              {contents.length === 1 ? "chapter" : "chapters"}
            </Text>
            <MoreIcon color={colors.ink} size={18} />
          </View>

          <Text numberOfLines={2} style={styles.contentsTitle}>
            {title}
          </Text>
          <Text style={styles.contentsMeta}>
            {isEpub
              ? "From the EPUB navigation"
              : isPdfSurface
                ? "From the PDF outline"
                : "From the document headings"}
          </Text>

          <View style={styles.contentsTableHead}>
            <Text style={styles.contentsTableLabel}>
              Chapters from the{" "}
              {isEpub ? "EPUB" : isPdfSurface ? "PDF" : "text"}
            </Text>
            <Text style={styles.contentsTableLabel}>Jump to</Text>
          </View>

          <View style={styles.contentsOptions}>
            {bookmarkPage !== null && !isEpub ? (
              <ActionButton
                label={`Bookmark · page ${bookmarkPage}`}
                onPress={() => {
                  pdfRef.current?.goToPage(bookmarkPage);
                  setOutlineOpen(false);
                }}
              />
            ) : null}
            {isEpub ? (
              <ActionButton
                label={
                  epubStyledView
                    ? "Show as text page"
                    : "Show original book styling"
                }
                onPress={() => setEpubStyledView((current) => !current)}
              />
            ) : null}
            {isEpub && epubStyledView ? (
              <ActionButton
                label="Text size"
                onPress={() => setTextSheetOpen(true)}
              />
            ) : null}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.contentsScroll}
          >
            {contents.length === 0 ? (
              <Text style={styles.cardText}>
                This document has no table of contents. Section headings still
                appear in the Player.
              </Text>
            ) : (
              contents.map((item, position) => {
                const active =
                  isPdfSurface &&
                  currentPage !== null &&
                  item.page <= currentPage.page &&
                  (contents[position + 1]?.page ?? Infinity) > currentPage.page;
                const percent = Math.round(
                  ((position + 1) / Math.max(1, contents.length)) * 100,
                );

                return (
                  <Pressable
                    accessibilityRole="button"
                    key={`${item.page}-${position}-${item.title}`}
                    onPress={() => {
                      if (isEpub) {
                        if (epubStyledView) {
                          epubRef.current?.goToChapter(item.page - 1);
                        } else {
                          setEpubStyledView(true);
                          setTimeout(
                            () => epubRef.current?.goToChapter(item.page - 1),
                            500,
                          );
                        }
                      } else if (isPdfSurface) {
                        pdfRef.current?.goToPage(item.page);
                      } else {
                        bookScrollRef.current?.scrollTo({
                          y: Math.max(
                            0,
                            (headingOffsets.current[item.page] ?? 0) - 12,
                          ),
                          animated: true,
                        });
                      }
                      setOutlineOpen(false);
                    }}
                    style={[
                      styles.contentsRow,
                      active ? styles.contentsRowActive : null,
                    ]}
                  >
                    <Text style={styles.contentsNumber}>
                      {String(position + 1).padStart(2, "0")}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.contentsRowTitle,
                        item.level > 1 ? styles.outlineIndent : null,
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={styles.contentsPercent}>{percent}%</Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : null}

      {saveNoteOpen && selection && document ? (
        <SaveNoteSheet
          documentId={document.id}
          documentTitle={document.title}
          onClose={() => setSaveNoteOpen(false)}
          page={selection.page || null}
          paragraphIndex={selectionParagraphIndex(selection.text, paragraphs)}
          passage={selection.text}
        />
      ) : null}

      {textSheetOpen ? (
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHeading}>
              <Text style={styles.sheetEyebrow}>Text settings</Text>
              <Text style={styles.sheetTitle}>
                {isEpub ? "Text size" : "Page view"}
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Close text settings"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setTextSheetOpen(false)}
            >
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          {isEpub ? (
            <View style={styles.sheetActions}>
              <ActionButton
                label="Smaller"
                onPress={() => {
                  const next = Math.max(
                    0.7,
                    Math.round((fontScale - 0.1) * 10) / 10,
                  );
                  setFontScale(next);
                  epubRef.current?.setFontScale(next);
                }}
              />
              <ActionButton
                label="Reset"
                onPress={() => {
                  setFontScale(1);
                  epubRef.current?.setFontScale(1);
                }}
              />
              <ActionButton
                label="Larger"
                onPress={() => {
                  const next = Math.min(
                    1.6,
                    Math.round((fontScale + 0.1) * 10) / 10,
                  );
                  setFontScale(next);
                  epubRef.current?.setFontScale(next);
                }}
              />
            </View>
          ) : (
            <Text style={styles.cardText}>
              Use pinch to zoom on a PDF page. Text size applies to ebooks only.
            </Text>
          )}
        </View>
      ) : null}

      {conversation.active ? (
        <AgentAudioWebView
          ref={audioEngineRef}
          onMicError={conversation.reportMicError}
          onPcm={conversation.sendMicAudio}
        />
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 56,
      paddingTop: 8,
      paddingHorizontal: 22,
    },
    topBarButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    topBarTitle: {
      flex: 1,
      textAlign: "center",
      paddingHorizontal: 8,
      fontFamily: fonts.uiSemibold,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    pageArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    pageAreaPaper: {
      backgroundColor: colors.page,
    },
    bookPage: {
      flexGrow: 1,
      paddingTop: 20,
      paddingRight: 66,
      paddingBottom: 12,
      paddingLeft: 30,
    },
    ribbon: {
      position: "absolute",
      right: 34,
      top: 0,
      width: 18,
      height: 52,
      backgroundColor: colors.accent,
    },
    ribbonNotch: {
      position: "absolute",
      bottom: -6,
      left: 0,
      width: 0,
      height: 0,
      borderLeftWidth: 9,
      borderRightWidth: 9,
      borderTopWidth: 6,
      borderLeftColor: colors.accent,
      borderRightColor: colors.accent,
      borderTopColor: colors.page,
    },
    runningHead: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8,
      letterSpacing: 0.96,
      textTransform: "uppercase",
      color: colors.muted,
    },
    bookChapter: {
      marginTop: 24,
      fontFamily: fonts.displayMediumItalic,
      fontSize: 27,
      lineHeight: 31,
      color: colors.title,
    },
    bookBody: {
      marginTop: 15,
      fontFamily: fonts.display,
      fontSize: 16.6,
      lineHeight: 27.2,
      color: colors.body,
    },
    bookSelected: {
      backgroundColor: colors.highlight,
    },
    bookDimmed: {
      opacity: 0.34,
    },
    keyError: {
      paddingHorizontal: 22,
      paddingBottom: 8,
      fontFamily: fonts.ui,
      fontSize: 12,
      lineHeight: 18,
      color: colors.danger,
    },
    bookMore: {
      marginTop: 20,
      alignItems: "flex-start",
    },
    pageMarker: {
      alignSelf: "center",
      marginTop: 28,
      width: 24,
      height: 24,
      borderRadius: 12,
      borderColor: colors.faint,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    pageMarkerText: {
      fontFamily: fonts.uiSemibold,
      fontSize: 7,
      textTransform: "uppercase",
      color: colors.muted,
    },
    progressRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 22,
      paddingVertical: 8,
    },
    progressLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    pressed: {
      opacity: 0.7,
    },
    keyRow: {
      flexDirection: "row",
      height: 48,
      borderTopColor: colors.line,
      borderTopWidth: 1,
    },
    key: {
      flex: 1,
      minHeight: 40,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },
    keyDivider: {
      width: 1,
      marginVertical: 6,
      backgroundColor: colors.line,
    },
    keyLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 10,
      color: colors.ink,
    },
    keyDisabled: {
      opacity: 0.5,
    },
    keyLabelDisabled: {
      color: colors.faint,
    },
    appBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 56,
      paddingHorizontal: spacing.md2,
      backgroundColor: colors.ground,
      zIndex: 6,
    },
    abButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
    },
    abButtonSaved: {
      borderColor: "rgba(201, 242, 74, 0.35)",
    },
    aaText: {
      fontFamily: fonts.display,
      fontSize: 15,
      letterSpacing: -0.3,
      color: colors.ink,
    },
    abTitle: {
      flex: 1,
      alignItems: "center",
      gap: 3,
      paddingHorizontal: spacing.sm,
    },
    abEyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.ink,
    },
    abPage: {
      fontFamily: fonts.mono,
      fontSize: 9,
      letterSpacing: 0.9,
      textTransform: "uppercase",
      color: colors.faint,
    },
    abRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    iconButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 18,
    },
    appBarCenter: {
      flex: 1,
      alignItems: "center",
    },
    appBarTitle: {
      fontFamily: fonts.display,
      fontSize: 17,
      color: colors.ink,
    },
    appBarMeta: {
      marginTop: 2,
      fontFamily: fonts.mono,
      fontSize: 9,
      letterSpacing: 0.4,
      textTransform: "uppercase",
      color: colors.faint,
    },
    appBarRight: {
      width: 36,
      alignItems: "center",
    },
    messageContent: {
      paddingHorizontal: spacing.md2,
      paddingBottom: spacing.xl,
      gap: spacing.md,
    },
    cardTitle: {
      fontFamily: fonts.display,
      fontSize: 19,
      color: colors.ink,
    },
    cardText: {
      marginTop: spacing.sm,
      fontFamily: fonts.ui,
      fontSize: 13.5,
      lineHeight: 21,
      color: colors.muted,
    },
    textContent: {
      paddingHorizontal: spacing.md2,
      paddingBottom: spacing.xl,
      gap: spacing.md,
    },
    textParagraph: {
      fontFamily: fonts.display,
      fontSize: 16,
      lineHeight: 26,
      color: colors.ink,
    },
    link: {
      marginTop: spacing.md,
      fontFamily: fonts.uiMedium,
      fontSize: 14,
      color: colors.accent,
      textDecorationLine: "underline",
    },
    loadingCard: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    loadingText: {
      fontFamily: fonts.ui,
      fontSize: 13,
      color: colors.muted,
    },
    livePill: {
      position: "absolute",
      left: spacing.md2,
      bottom: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderColor: "rgba(201, 242, 74, 0.38)",
      borderWidth: 1,
      backgroundColor: colors.surface,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.accent,
    },
    livePillText: {
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      letterSpacing: 0.6,
      textTransform: "uppercase",
      color: colors.accent,
    },
    explainTile: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accentSoft,
    },
    explainChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    explainChip: {
      height: 35,
      justifyContent: "center",
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderWidth: 1,
      paddingHorizontal: 12,
    },
    explainChipText: {
      fontFamily: fonts.uiMedium,
      fontSize: 12,
      color: colors.muted,
    },
    askPill: {
      height: 35,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 999,
      backgroundColor: "rgba(201, 242, 74, 0.11)",
      borderColor: "rgba(201, 242, 74, 0.42)",
      borderWidth: 1,
      paddingHorizontal: 12,
    },
    askPillText: {
      fontFamily: fonts.uiMedium,
      fontSize: 12,
      color: colors.accent,
    },
    selectionCard: {
      position: "absolute",
      left: spacing.md2,
      right: spacing.md2,
      bottom: 12,
      gap: 10,
      borderRadius: 20,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      paddingTop: 11,
      paddingHorizontal: 14,
      paddingBottom: 12,
      shadowColor: "#000000",
      shadowOpacity: 0.55,
      shadowRadius: 28,
      shadowOffset: { width: 0, height: 14 },
      elevation: 16,
    },
    listenBar: {
      position: "absolute",
      left: spacing.md2,
      right: spacing.md2,
      bottom: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm2,
      borderRadius: 20,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.sm2,
      shadowColor: "#000000",
      shadowOpacity: 0.5,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 12,
    },
    listenInfo: {
      flex: 1,
      gap: 6,
    },
    listenTitle: {
      fontFamily: fonts.display,
      fontSize: 19,
      lineHeight: 23,
      color: colors.ink,
    },
    listenMetaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    listenMeta: {
      fontFamily: fonts.mono,
      fontSize: 10,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: colors.faint,
    },
    listenPercent: {
      color: colors.accent,
    },
    selectionPage: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    selTextAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingVertical: 8,
      paddingBottom: 10,
    },
    selExplain: {
      borderBottomColor: colors.accent,
      borderBottomWidth: 2,
    },
    selActionLabel: {
      fontFamily: fonts.display,
      fontSize: 22,
      color: colors.ink,
    },
    selAccent: {
      color: colors.accent,
    },
    selSecondaryRow: {
      flexDirection: "row",
      gap: spacing.md,
      marginTop: 2,
    },
    selSmallAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    selSmallLabel: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.muted,
    },
    selMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    selMetaLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    selDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.accent,
    },
    selMetaText: {
      fontFamily: fonts.monoMedium,
      fontSize: 9,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.accent,
    },
    selActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    selAction: {
      height: 44,
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 13,
    },
    selPrimary: {
      backgroundColor: colors.accent,
    },
    selPrimaryText: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      color: colors.accentInk,
    },
    selSecondary: {
      backgroundColor: colors.raised,
      borderColor: colors.line,
      borderWidth: 1,
    },
    selSecondaryText: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      color: colors.ink,
    },
    selNotes: {
      backgroundColor: colors.accentSoft,
      borderColor: "rgba(201, 242, 74, 0.32)",
      borderWidth: 1,
    },
    selNotesText: {
      fontFamily: fonts.uiMedium,
      fontSize: 12,
      color: colors.accent,
    },
    selMore: {
      flexDirection: "row",
      gap: spacing.md,
      paddingTop: 2,
    },
    selMoreButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 2,
    },
    selMoreText: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.muted,
    },
    selIcon: {
      width: 44,
      height: 44,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.raised,
      borderColor: colors.line,
      borderWidth: 1,
    },
    sheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: "78%",
      gap: spacing.sm2,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderColor: colors.line,
      borderWidth: 1,
      borderBottomWidth: 0,
      backgroundColor: colors.surface,
      padding: spacing.md2,
      paddingBottom: spacing.xl,
      shadowColor: "#000000",
      shadowOpacity: 0.5,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: -10 },
      elevation: 16,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    sheetHeading: {
      flex: 1,
      gap: 2,
    },
    sheetEyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 9,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.accent,
    },
    sheetTitle: {
      fontFamily: fonts.display,
      fontSize: 23,
      lineHeight: 27,
      color: colors.ink,
    },
    sheetMeta: {
      fontFamily: fonts.monoMedium,
      fontSize: 9,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.accent,
    },
    sheetActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    selectionQuote: {
      fontFamily: fonts.display,
      fontSize: 15,
      lineHeight: 22,
      color: colors.ink,
    },
    quoteCard: {
      gap: spacing.xs,
      borderRadius: 15,
      borderLeftColor: colors.accent,
      borderLeftWidth: 2,
      backgroundColor: colors.raised,
      padding: spacing.sm2,
    },
    quoteMeta: {
      fontFamily: fonts.mono,
      fontSize: 9,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.accent,
    },
    quoteText: {
      fontFamily: fonts.display,
      fontSize: 14.5,
      lineHeight: 21,
      color: colors.ink,
    },
    explainScroll: {
      maxHeight: 220,
    },
    explainLoading: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.md,
    },
    explainText: {
      fontFamily: fonts.display,
      fontSize: 14.5,
      lineHeight: 23,
      color: colors.ink,
    },
    errorText: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 20,
      color: colors.danger,
    },
    askStatus: {
      fontFamily: fonts.ui,
      fontSize: 13.5,
      color: colors.ink,
    },
    privacyNote: {
      fontFamily: fonts.ui,
      fontSize: 11.5,
      lineHeight: 18,
      color: colors.muted,
    },
    outlineScroll: {
      maxHeight: 380,
    },
    outlineExtra: {
      marginTop: 10,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    outlineRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
      borderBottomColor: colors.line,
      borderBottomWidth: StyleSheet.hairlineWidth,
      paddingVertical: spacing.sm2,
    },
    outlineTitle: {
      flex: 1,
      fontFamily: fonts.ui,
      fontSize: 13.5,
      lineHeight: 19,
      color: colors.ink,
    },
    outlineIndent: {
      marginLeft: spacing.md,
      color: colors.muted,
    },
    outlinePage: {
      fontFamily: fonts.mono,
      fontSize: 10,
      color: colors.faint,
    },

    explainSheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: "72%",
      gap: 10,
      borderTopColor: colors.line,
      borderTopWidth: 1,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
    },
    explainTitle: {
      fontFamily: fonts.display,
      fontSize: 27,
      lineHeight: 31,
      color: colors.ink,
    },
    explainQuote: {
      borderLeftColor: colors.accent,
      borderLeftWidth: 2,
      paddingLeft: 14,
      paddingVertical: 2,
    },
    explainQuoteText: {
      fontFamily: fonts.displayItalic,
      fontSize: 20,
      lineHeight: 30,
      color: colors.ink,
    },
    explainAnswer: {
      fontFamily: fonts.display,
      fontSize: 18.5,
      lineHeight: 30,
      color: colors.ink,
    },
    explainFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 24,
      paddingTop: 12,
      borderTopColor: colors.line,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    explainAction: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingBottom: 6,
    },
    explainActionActive: {
      borderBottomColor: colors.accent,
      borderBottomWidth: 2,
    },
    explainActionText: {
      fontFamily: fonts.display,
      fontSize: 22,
      color: colors.ink,
    },
    explainActionAccent: {
      color: colors.accent,
    },
    explainSecondary: {
      flexDirection: "row",
      gap: 16,
    },
    explainSecondaryText: {
      fontFamily: fonts.ui,
      fontSize: 12,
      color: colors.muted,
      textDecorationLine: "underline",
    },

    contentsScreen: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 25,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.sm,
    },
    contentsTopBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 44,
    },
    contentsTopTitle: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    contentsTitle: {
      marginTop: spacing.sm,
      fontFamily: fonts.display,
      fontSize: 40,
      lineHeight: 42,
      letterSpacing: -1,
      color: colors.ink,
    },
    contentsMeta: {
      marginTop: 8,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    contentsTableHead: {
      marginTop: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: 10,
      borderBottomColor: colors.line,
      borderBottomWidth: 1,
    },
    contentsTableLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    contentsOptions: {
      marginTop: spacing.sm,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    contentsScroll: {
      marginTop: 4,
    },
    contentsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm2,
      paddingVertical: 14,
      paddingHorizontal: 4,
    },
    contentsRowActive: {
      borderLeftColor: colors.accent,
      borderLeftWidth: 3,
      backgroundColor: "rgba(201, 242, 74, 0.06)",
      paddingLeft: 10,
    },
    contentsNumber: {
      width: 22,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.6,
      color: colors.faint,
    },
    contentsRowTitle: {
      flex: 1,
      fontFamily: fonts.display,
      fontSize: 24,
      lineHeight: 28,
      color: colors.ink,
    },
    contentsPercent: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      color: colors.muted,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
