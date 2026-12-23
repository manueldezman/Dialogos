import {
  setAudioModeAsync,
  useAudioPlaylist,
  useAudioPlaylistStatus,
} from "expo-audio";
import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { loadAlignment, type SavedAlignment } from "@/audiobook/alignmentStore";
import { loadTranscript } from "@/audiobook/transcriptStore";
import type { AudiobookTranscript } from "@/audiobook/transcription";
import { ActionButton } from "@/components/ActionButton";
import { AppMenu, type AppMenuItem } from "@/components/AppMenu";
import { AskSheet } from "@/components/AskSheet";
import { ProgressBar } from "@/components/ProgressBar";
import { SaveNoteSheet } from "@/components/SaveNoteSheet";
import { VoiceOrb } from "@/components/VoiceOrb";
import { Card } from "@/components/Card";
import { PlayButton } from "@/components/PlayButton";
import { Screen } from "@/components/Screen";
import { Waveform } from "@/components/Waveform";
import {
  BookmarkIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  MoreIcon,
  NextChapterIcon,
  PauseIcon,
  PlayIcon,
  PreviousChapterIcon,
} from "@/components/icons";
import {
  AgentAudioWebView,
  type AgentAudioEngineHandle,
} from "@/conversation/AgentAudioWebView";
import { useVoiceConversation } from "@/conversation/useVoiceConversation";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { formatBytes } from "@/documents/format";
import {
  readMarkdown,
  SOURCE_AUDIOBOOK_NAME,
  sourceFile,
} from "@/documents/files";
import type { StoredDocument } from "@/documents/types";
import {
  paragraphAudioFile,
  readParagraphMeta,
  type ParagraphMeta,
} from "@/preparation/audioFiles";
import {
  splitMarkdownIntoParagraphs,
  type NarrationParagraph,
} from "@/preparation/paragraphs";
import {
  loadReadingProgress,
  saveReadingProgress,
} from "@/preparation/progress";
import { documentSections } from "@/preparation/sections";
import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type LoadedParagraph = {
  index: number;
  meta: ParagraphMeta | null;
  error: string | null;
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

function formatTimestamp(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
  }

  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function RoundButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

function NarrationPlayer({
  document,
  onClose,
}: {
  document: StoredDocument;
  onClose: () => void;
}) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors, scheme } = useTheme();
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const { documents, transcribeDocument, attachCompanion } = useDocuments();
  const isAudiobook = document.kind === "audiobook";
  const companion = document.companionDocumentId
    ? documents.find((item) => item.id === document.companionDocumentId)
    : undefined;
  const companionCandidates = documents.filter(
    (item) =>
      item.id !== document.id &&
      item.kind !== "audiobook" &&
      item.status !== "extracting",
  );
  const documentParagraphCount = document.audioParagraphCount ?? 0;
  const playableParagraphs = isAudiobook
    ? 1
    : Math.min(
        document.readyParagraphs ?? documentParagraphCount,
        documentParagraphCount,
      );
  const [initialPlayable] = useState(() => playableParagraphs);
  const total = isAudiobook ? 1 : documentParagraphCount;
  const sources = useMemo(() => {
    if (isAudiobook) {
      return [{ uri: sourceFile(document.id, SOURCE_AUDIOBOOK_NAME).uri }];
    }

    const list: { uri: string }[] = [];

    for (let position = 1; position <= initialPlayable; position += 1) {
      list.push({ uri: paragraphAudioFile(document.id, position).uri });
    }

    return list;
  }, [document.id, initialPlayable, isAudiobook]);
  const playlist = useAudioPlaylist({ sources, updateInterval: 100 });
  const status = useAudioPlaylistStatus(playlist);
  const index = Math.min(
    Math.max(1, status.currentIndex + 1),
    Math.max(1, playlist.trackCount),
  );
  const [loaded, setLoaded] = useState<LoadedParagraph | null>(null);
  const [paragraphs, setParagraphs] = useState<NarrationParagraph[]>([]);
  const [showSections, setShowSections] = useState(false);
  const [transcript, setTranscript] = useState<AudiobookTranscript | null>(
    null,
  );
  const [alignment, setAlignment] = useState<SavedAlignment | null>(null);
  const [transcriptBusy, setTranscriptBusy] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [companionError, setCompanionError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [askSheetOpen, setAskSheetOpen] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  useEffect(() => {
    if (!transcriptOpen) {
      return;
    }

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setTranscriptOpen(false);
        return true;
      },
    );

    return () => subscription.remove();
  }, [transcriptOpen]);
  const [saveNoteOpen, setSaveNoteOpen] = useState(false);
  const [selectionAnchor, setSelectionAnchor] = useState<{
    line: number;
    word: number;
  } | null>(null);
  const [selectionFocus, setSelectionFocus] = useState<{
    line: number;
    word: number;
  } | null>(null);
  const [moreItems, setMoreItems] = useState<AppMenuItem[]>([]);
  const [companionOpen, setCompanionOpen] = useState(false);
  const pendingSeekRef = useRef<number | null>(null);
  const restoredRef = useRef(false);
  const latestRef = useRef({ index: 1, time: 0 });
  const lastSaveRef = useRef(0);
  const wasPlayingRef = useRef(false);
  const knownTracksRef = useRef(initialPlayable);
  const waitingRef = useRef(false);
  const paragraphScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const transcriptScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const transcriptOffsetsRef = useRef<Record<number, number>>({});
  const transcriptJumpPendingRef = useRef(false);
  const contentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);

  useEffect(() => {
    let active = true;

    if (isAudiobook) {
      return () => {
        active = false;
      };
    }

    readParagraphMeta(document.id, index)
      .then((meta) => {
        if (!active) {
          return;
        }

        setLoaded(
          meta
            ? { index, meta, error: null }
            : {
                index,
                meta: null,
                error: "The saved text for this paragraph is missing.",
              },
        );
      })
      .catch((readError: unknown) => {
        if (!active) {
          return;
        }

        setLoaded({
          index,
          meta: null,
          error:
            readError instanceof Error && readError.message
              ? readError.message
              : "Dialogos could not read this paragraph.",
        });
      });

    return () => {
      active = false;
    };
  }, [document.id, index, isAudiobook]);

  useEffect(() => {
    let active = true;

    if (isAudiobook) {
      return () => {
        active = false;
      };
    }

    readMarkdown(document.id)
      .then((markdown) => {
        if (active) {
          setParagraphs(splitMarkdownIntoParagraphs(markdown));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [document.id, isAudiobook]);

  useEffect(() => {
    let active = true;

    if (!isAudiobook) {
      return () => {
        active = false;
      };
    }

    Promise.all([loadTranscript(document.id), loadAlignment(document.id)])
      .then(([savedTranscript, savedAlignment]) => {
        if (active) {
          setTranscript(savedTranscript);
          setAlignment(savedAlignment);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [document.id, isAudiobook]);

  useEffect(() => {
    let active = true;

    if (!preferences.resumeWhereLeftOff) {
      restoredRef.current = true;
      return () => {
        active = false;
      };
    }

    loadReadingProgress(document.id)
      .then((progress) => {
        if (!active) {
          return;
        }

        if (progress) {
          const target = Math.min(
            Math.max(0, progress.paragraphIndex - 1),
            Math.max(0, initialPlayable - 1),
          );
          pendingSeekRef.current = progress.time > 0 ? progress.time : null;
          latestRef.current = {
            index: target + 1,
            time: progress.time,
          };
          playlist.skipTo(target);
        }

        restoredRef.current = true;
      })
      .catch(() => {
        restoredRef.current = true;
      });

    return () => {
      active = false;
    };
  }, [document.id, initialPlayable, playlist, preferences.resumeWhereLeftOff]);

  useEffect(() => {
    if (isAudiobook || playableParagraphs <= knownTracksRef.current) {
      return;
    }

    for (
      let position = knownTracksRef.current + 1;
      position <= playableParagraphs;
      position += 1
    ) {
      playlist.add({ uri: paragraphAudioFile(document.id, position).uri });
    }

    knownTracksRef.current = playableParagraphs;

    if (waitingRef.current) {
      waitingRef.current = false;
      playlist.play();
    }
  }, [document.id, isAudiobook, playlist, playableParagraphs]);

  useEffect(() => {
    const subscription = playlist.addListener(
      "playlistStatusUpdate",
      (next) => {
        latestRef.current = {
          index: next.currentIndex + 1,
          time: next.currentTime,
        };

        if (pendingSeekRef.current !== null && next.isLoaded) {
          const target = pendingSeekRef.current;
          pendingSeekRef.current = null;
          void playlist.seekTo(target);
        }

        if (!restoredRef.current) {
          return;
        }

        const now = Date.now();

        if (next.playing && now - lastSaveRef.current > 5000) {
          lastSaveRef.current = now;
          void saveReadingProgress(document.id, {
            paragraphIndex: next.currentIndex + 1,
            time: next.currentTime,
            updatedAt: now,
          });
        }

        if (wasPlayingRef.current && !next.playing) {
          void saveReadingProgress(document.id, {
            paragraphIndex: next.currentIndex + 1,
            time: next.currentTime,
            updatedAt: now,
          });

          if (
            !isAudiobook &&
            next.currentIndex >= knownTracksRef.current - 1 &&
            knownTracksRef.current < documentParagraphCount
          ) {
            waitingRef.current = true;
          }
        }

        wasPlayingRef.current = next.playing;
      },
    );

    return () => subscription.remove();
  }, [document.id, documentParagraphCount, isAudiobook, playlist]);

  useEffect(() => {
    const documentId = document.id;

    return () => {
      if (!restoredRef.current) {
        return;
      }

      const latest = latestRef.current;
      void saveReadingProgress(documentId, {
        paragraphIndex: latest.index,
        time: latest.time,
        updatedAt: Date.now(),
      });
    };
  }, [document.id]);

  useEffect(() => {
    // The native playlist exposes playbackRate as a settable property.
    // eslint-disable-next-line react-hooks/immutability
    playlist.playbackRate = preferences.narrationSpeed;
  }, [playlist, preferences.narrationSpeed]);

  useEffect(() => {
    // Expo Go does not include the expo-audio playback service, so these calls
    // fail there. They work in a development build or a standalone app.
    if (Constants.expoGoConfig) {
      return;
    }

    void setAudioModeAsync({
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
      playsInSilentMode: true,
    }).catch(() => undefined);

    playlist.setActiveForLockScreen(
      true,
      { title: document.title, artist: "Dialogos" },
      {
        showNextTrack: true,
        showPreviousTrack: true,
        showSeekBackward: true,
        showSeekForward: true,
      },
    );

    return () => {
      playlist.clearLockScreenControls();
    };
  }, [document.title, playlist]);

  const sections = useMemo(
    () => (isAudiobook ? [] : documentSections(paragraphs)),
    [isAudiobook, paragraphs],
  );
  const chapterEntries = document.chapters ?? [];
  const currentChapterIndex =
    isAudiobook && chapterEntries.length > 0
      ? chapterEntries.reduce(
          (active, chapter, position) =>
            chapter.start <= status.currentTime + 0.25 ? position : active,
          0,
        )
      : -1;
  const current = loaded?.index === index ? loaded : null;
  const words = current?.meta?.words ?? [];
  const activeParagraphWordIndex = (() => {
    let active = -1;

    for (let position = 0; position < words.length; position += 1) {
      if (words[position].start <= status.currentTime + 0.01) {
        active = position;
      } else {
        break;
      }
    }

    return active;
  })();
  const duration = status.duration > 0 ? status.duration : 0;
  const progress = duration > 0 ? (status.currentTime / duration) * 100 : 0;
  const characterOffset = words
    .slice(0, Math.max(0, activeParagraphWordIndex))
    .reduce((sum, word) => sum + word.text.length + 1, 0);
  const totalCharacters = words.reduce(
    (sum, word) => sum + word.text.length + 1,
    1,
  );

  useEffect(() => {
    if (activeParagraphWordIndex < 0) {
      return;
    }

    const contentHeight = contentHeightRef.current;
    const viewportHeight = viewportHeightRef.current;

    if (contentHeight <= viewportHeight) {
      return;
    }

    const target =
      (characterOffset / totalCharacters) * contentHeight - viewportHeight / 2;
    paragraphScrollRef.current?.scrollTo({
      y: Math.max(0, target),
      animated: true,
    });
  }, [activeParagraphWordIndex, characterOffset, totalCharacters]);

  const sectionPosition = isAudiobook
    ? currentChapterIndex
    : (() => {
        let position = -1;

        sections.forEach((section, sectionIndex) => {
          if (section.paragraphIndex <= index) {
            position = sectionIndex;
          }
        });

        return position;
      })();

  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const resumeAfterConversationRef = useRef(false);
  const handleListeningChange = useCallback(
    (listening: boolean) => {
      if (listening) {
        resumeAfterConversationRef.current = statusRef.current.playing;
        playlist.pause();
        return;
      }

      if (resumeAfterConversationRef.current) {
        resumeAfterConversationRef.current = false;
        playlist.play();
      }
    },
    [playlist],
  );

  const audioEngineRef = useRef<AgentAudioEngineHandle>(null);
  const conversation = useVoiceConversation({
    document,
    paragraphs,
    context: {
      title: document.title,
      sectionTitle: isAudiobook
        ? (chapterEntries[currentChapterIndex]?.title ?? null)
        : (sections[sectionPosition]?.title ?? null),
      paragraphText: current?.meta?.text ?? "",
      paragraphIndex: index,
      totalParagraphs: total,
    },
    apiKey: preferences.deepgramApiKey,
    voiceId: preferences.conversationVoiceId,
    audioEngineRef,
    onListeningChange: handleListeningChange,
  });

  function jumpToParagraph(target: number) {
    if (restoredRef.current) {
      void saveReadingProgress(document.id, {
        paragraphIndex: index,
        time: status.currentTime,
        updatedAt: Date.now(),
      });
    }

    playlist.skipTo(
      Math.min(Math.max(0, target - 1), Math.max(0, playableParagraphs - 1)),
    );
  }

  function seekToChapter(position: number) {
    const chapter = chapterEntries[position];

    if (chapter) {
      void playlist.seekTo(chapter.start);
    }
  }

  function togglePlayback() {
    if (status.playing) {
      playlist.pause();
      return;
    }

    playlist.play();
  }

  function goToPreviousSection() {
    if (isAudiobook) {
      if (currentChapterIndex < 0) {
        return;
      }

      const chapter = chapterEntries[currentChapterIndex];

      if (chapter && status.currentTime - chapter.start > 3) {
        seekToChapter(currentChapterIndex);
        return;
      }

      seekToChapter(Math.max(0, currentChapterIndex - 1));
      return;
    }

    if (sectionPosition >= 0) {
      const sectionStart = sections[sectionPosition].paragraphIndex;

      if (index > sectionStart) {
        jumpToParagraph(sectionStart);
        return;
      }

      if (sectionPosition > 0) {
        jumpToParagraph(sections[sectionPosition - 1].paragraphIndex);
        return;
      }
    }

    jumpToParagraph(1);
  }

  function goToNextSection() {
    if (isAudiobook) {
      seekToChapter(
        Math.min(chapterEntries.length - 1, currentChapterIndex + 1),
      );
      return;
    }

    const next = sections[sectionPosition + 1];

    if (next) {
      jumpToParagraph(next.paragraphIndex);
    }
  }

  function cycleSpeed() {
    const position = SPEEDS.indexOf(preferences.narrationSpeed);
    const next = SPEEDS[(position + 1) % SPEEDS.length];
    updatePreferences({ narrationSpeed: next });
  }

  async function handleAttachCompanion(companionId: string) {
    setCompanionError(null);

    try {
      await attachCompanion(document.id, companionId);
    } catch (error) {
      setCompanionError(
        error instanceof Error && error.message
          ? error.message
          : "Dialogos could not attach this ebook.",
      );
    }
  }

  async function handleTranscribe() {
    setTranscriptBusy(true);
    setTranscriptError(null);

    try {
      await transcribeDocument(document.id);
      setTranscript(await loadTranscript(document.id));
    } catch (error) {
      setTranscriptError(
        error instanceof Error && error.message
          ? error.message
          : "Dialogos could not transcribe this audiobook.",
      );
    } finally {
      setTranscriptBusy(false);
    }
  }

  function stopPlayback() {
    playlist.pause();
    void playlist.seekTo(0);
    playlist.skipTo(0);
  }

  function openMoreMenu() {
    const items: AppMenuItem[] = [];

    if (isAudiobook && !transcript) {
      items.push({
        label: "Transcribe audiobook",
        onPress: () => void handleTranscribe(),
      });
    }

    if (isAudiobook) {
      items.push(
        companion
          ? {
              label: "Open companion ebook",
              onPress: () =>
                router.push({
                  pathname: "/reader",
                  params: { documentId: companion.id },
                }),
            }
          : {
              label: "Attach ebook",
              onPress: () => setCompanionOpen(true),
            },
      );
    } else {
      items.push({
        label: "Previous paragraph",
        onPress: () => jumpToParagraph(index - 1),
      });
      items.push({
        label: "Next paragraph",
        onPress: () => jumpToParagraph(index + 1),
      });
    }

    if (isAudiobook && transcript) {
      items.push({
        label: "Transcript",
        onPress: () => setTranscriptOpen(true),
      });
    }

    items.push({ label: "Stop playback", onPress: stopPlayback });
    items.push({
      label: showSections ? "Hide sections" : "Show sections",
      onPress: () => setShowSections((visible) => !visible),
    });
    items.push({ label: "Back to list", onPress: onClose });
    setMoreItems(items);
    setMoreOpen(true);
  }

  const [bookmarkTime, setBookmarkTime] = useState<number | null>(null);

  type NarrationLine = {
    text: string;
    start: number;
    end: number;
    words?: { text: string; start: number; end: number }[];
  };

  function splitWordsIntoSentences(
    words: { text: string; start: number; end: number }[],
  ): NarrationLine[] {
    const lines: NarrationLine[] = [];
    let current: { text: string; start: number; end: number }[] = [];

    const flush = () => {
      if (current.length === 0) {
        return;
      }

      lines.push({
        text: current.map((word) => word.text).join(" "),
        start: current[0].start,
        end: current[current.length - 1].end,
        words: current,
      });
      current = [];
    };

    for (const word of words) {
      current.push(word);

      if (/[.!?]["'”’\])]?$/.test(word.text)) {
        flush();
      }
    }

    flush();
    return lines;
  }

  const transcriptWordLines: { text: string; start: number; end: number }[] =
    alignment && alignment.words.length > 0
      ? alignment.words
      : (transcript?.words ?? []).map((word) => ({
          text: word.word,
          start: word.start,
          end: word.end,
        }));
  const narrationLines: NarrationLine[] = isAudiobook
    ? splitWordsIntoSentences(transcriptWordLines)
    : paragraphs.map((paragraph) => ({
        text: paragraph.text,
        start: paragraph.index,
        end: paragraph.index,
        words:
          current?.index === paragraph.index && words.length > 0
            ? words.map((word) => ({
                text: word.text,
                start: word.start,
                end: word.end,
              }))
            : undefined,
      }));
  const currentLineIndex = isAudiobook
    ? narrationLines.reduce(
        (active, line, position) =>
          line.start <= status.currentTime + 0.05 ? position : active,
        0,
      )
    : Math.min(index - 1, Math.max(0, narrationLines.length - 1));
  function renderLine(line: NarrationLine, isCurrent: boolean) {
    if (isCurrent && line.words && line.words.length > 0) {
      return line.words.map((word, wordIndex) => (
        <Text
          key={`${wordIndex}-${word.text}`}
          style={
            word.start <= status.currentTime + 0.01 &&
            status.currentTime < word.end + 0.05
              ? styles.liveWord
              : undefined
          }
        >
          {word.text}
          {wordIndex < (line.words?.length ?? 0) - 1 ? " " : ""}
        </Text>
      ));
    }

    return line.text;
  }

  function transcriptLineWords(line: NarrationLine) {
    if (line.words && line.words.length > 0) {
      return line.words;
    }

    return line.text
      .split(/\s+/)
      .filter(Boolean)
      .map((text) => ({ text, start: -1, end: -1 }));
  }

  function orderedSelection() {
    if (!selectionAnchor || !selectionFocus) {
      return null;
    }

    const anchor = selectionAnchor;
    const focus = selectionFocus;
    const anchorFirst =
      anchor.line < focus.line ||
      (anchor.line === focus.line && anchor.word <= focus.word);

    return anchorFirst ? [anchor, focus] : [focus, anchor];
  }

  function isWordSelected(line: number, word: number) {
    const range = orderedSelection();

    if (!range) {
      return false;
    }

    const [start, end] = range;

    if (line < start.line || line > end.line) {
      return false;
    }

    if (line === start.line && word < start.word) {
      return false;
    }

    if (line === end.line && word > end.word) {
      return false;
    }

    return true;
  }

  function handleTranscriptWord(line: number, word: number) {
    if (!selectionAnchor || selectionFocus) {
      setSelectionAnchor({ line, word });
      setSelectionFocus(null);
      return;
    }

    const anchor = selectionAnchor;

    if (line < anchor.line || (line === anchor.line && word < anchor.word)) {
      setSelectionAnchor({ line, word });
      setSelectionFocus(anchor);
    } else {
      setSelectionFocus({ line, word });
    }
  }

  function selectedTranscriptText() {
    const range = orderedSelection();

    if (!range) {
      return "";
    }

    const [start, end] = range;
    const parts: string[] = [];

    for (let line = start.line; line <= end.line; line += 1) {
      const lineWords = transcriptLineWords(
        narrationLines[line] ?? { text: "", start: 0, end: 0 },
      );
      const from = line === start.line ? start.word : 0;
      const to = line === end.line ? end.word : lineWords.length - 1;

      for (let word = from; word <= to; word += 1) {
        const value = lineWords[word]?.text;

        if (value) {
          parts.push(value);
        }
      }
    }

    return parts.join(" ");
  }

  const selectedWordCount = selectedTranscriptText()
    .split(/\s+/)
    .filter(Boolean).length;
  useEffect(() => {
    if (!transcriptOpen) {
      return;
    }

    transcriptJumpPendingRef.current = true;
    const timer = setTimeout(() => {
      const offset = transcriptOffsetsRef.current[currentLineIndex];

      if (transcriptJumpPendingRef.current && offset !== undefined) {
        transcriptScrollRef.current?.scrollTo({
          y: Math.max(0, offset - 80),
          animated: false,
        });
        transcriptJumpPendingRef.current = false;
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [currentLineIndex, transcriptOpen]);

  const firstVisibleLine = Math.max(0, currentLineIndex - 2);
  const visibleLines = narrationLines.slice(
    firstVisibleLine,
    currentLineIndex + 4,
  );
  const chapterLabel = isAudiobook
    ? chapterEntries.length > 0
      ? `Chapter ${currentChapterIndex + 1} of ${chapterEntries.length}`
      : "Audiobook"
    : `Paragraph ${index} of ${total}`;
  const chapterTitle = isAudiobook
    ? (chapterEntries[currentChapterIndex]?.title ?? document.title)
    : (sections[sectionPosition]?.title ?? document.title);
  const remainingToChapter =
    isAudiobook && chapterEntries[currentChapterIndex + 1]
      ? chapterEntries[currentChapterIndex + 1].start - status.currentTime
      : duration - status.currentTime;
  const metaLine = isAudiobook
    ? ["Audiobook", chapterTitle, duration > 0 ? formatTimestamp(duration) : ""]
        .filter(Boolean)
        .join(" · ")
    : [`${document.kind.toUpperCase()}`, `${total} paragraphs`].join(" · ");

  function toggleBookmark() {
    if (bookmarkTime !== null) {
      void playlist.seekTo(bookmarkTime);
      setBookmarkTime(null);
      return;
    }

    setBookmarkTime(status.currentTime);
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg height={520} style={styles.ambientGlow} width="100%">
          <Defs>
            <RadialGradient
              cx="50%"
              cy="260"
              gradientUnits="userSpaceOnUse"
              id="playerGlow"
              r="260"
            >
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.16} />
              <Stop offset="0.72" stopColor={colors.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="520" fill="url(#playerGlow)" />
        </Svg>
      </View>
      <View style={styles.appBar}>
        <RoundButton label="Minimize player" onPress={onClose}>
          <ChevronDownIcon color={colors.ink} />
        </RoundButton>
        <Text style={styles.nowPlaying}>
          Now playing · {isAudiobook ? "Original audio" : "Narration"}
        </Text>
        <RoundButton label="More options" onPress={openMoreMenu}>
          <MoreIcon color={colors.ink} />
        </RoundButton>
      </View>

      <View style={styles.playerContent}>
        <Text numberOfLines={2} style={styles.bookTitle}>
          {document.title}
        </Text>
        <Text style={styles.bookMeta}>{metaLine}</Text>

        <Pressable
          accessibilityLabel="Open the transcript"
          accessibilityRole="button"
          onPress={() => {
            const line = narrationLines[currentLineIndex];
            const count = line ? transcriptLineWords(line).length : 0;

            if (count > 0) {
              setSelectionAnchor({ line: currentLineIndex, word: 0 });
              setSelectionFocus({ line: currentLineIndex, word: count - 1 });
            }

            setTranscriptOpen(true);
          }}
          style={styles.linesBlock}
        >
          {visibleLines.length === 0 ? (
            <Text style={styles.lineText}>Loading the narration</Text>
          ) : (
            visibleLines.map((line, position) => {
              const absolute = firstVisibleLine + position;
              const offset = absolute - currentLineIndex;
              const isCurrent = offset === 0;
              const opacity =
                offset < 0
                  ? Math.max(0.22, 1 + offset * 0.34)
                  : Math.max(0.16, 1 - offset * 0.26);

              return (
                <Text
                  key={`${absolute}-${line.start}`}
                  style={[
                    styles.lineText,
                    isCurrent ? styles.lineCurrent : null,
                    { opacity },
                  ]}
                >
                  {renderLine(line, isCurrent)}
                </Text>
              );
            })
          )}
        </Pressable>

        <View style={styles.fixedControls}>
          <View style={styles.waveBlock}>
            <Waveform percent={progress} />
            <View style={styles.waveTimes}>
              <Text style={[styles.waveTime, styles.waveTimeLeft]}>
                {formatTimestamp(status.currentTime)}
              </Text>
              <Text style={styles.waveTime}>
                {chapterTitle ? `${chapterTitle} · ` : ""}
                {formatTimestamp(Math.max(0, remainingToChapter))} left
              </Text>
              <Text style={styles.waveTime}>{formatTimestamp(duration)}</Text>
            </View>
          </View>

          <View style={styles.chapterRow}>
            <Pressable
              accessibilityLabel="Previous chapter"
              accessibilityRole="button"
              hitSlop={8}
              onPress={goToPreviousSection}
            >
              <PreviousChapterIcon color={colors.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowSections((visible) => !visible)}
              style={styles.chapterCenter}
            >
              <Text style={styles.chapterEyebrow}>{chapterLabel}</Text>
              <View style={styles.chapterTitleRow}>
                <Text numberOfLines={1} style={styles.chapterTitle}>
                  {chapterTitle}
                </Text>
                <ChevronDownIcon color={colors.muted} size={13} />
              </View>
            </Pressable>
            <Pressable
              accessibilityLabel="Next chapter"
              accessibilityRole="button"
              hitSlop={8}
              onPress={goToNextSection}
            >
              <NextChapterIcon color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.transportRow}>
            <Pressable
              accessibilityLabel="Change speed"
              accessibilityRole="button"
              hitSlop={8}
              onPress={cycleSpeed}
            >
              <Text style={styles.speedLabel}>
                {preferences.narrationSpeed.toFixed(1)}×
              </Text>
            </Pressable>
            <PlayButton
              playing={status.playing}
              size="lg"
              onPress={togglePlayback}
            />
            <Pressable
              accessibilityLabel={
                bookmarkTime !== null ? "Go to bookmark" : "Bookmark this spot"
              }
              accessibilityRole="button"
              hitSlop={8}
              onPress={toggleBookmark}
            >
              <BookmarkIcon
                color={bookmarkTime !== null ? colors.accent : colors.ink}
                filled={bookmarkTime !== null}
                size={20}
              />
            </Pressable>
          </View>

          {transcriptBusy ? (
            <Text style={styles.noteText}>
              Transcribing the audiobook with Deepgram
            </Text>
          ) : transcriptError ? (
            <Text style={styles.errorText}>{transcriptError}</Text>
          ) : null}

          {companionError ? (
            <Text style={styles.errorText}>{companionError}</Text>
          ) : null}

          {conversation.status === "connecting" ? (
            <Text style={styles.noteText}>Connecting to the voice agent</Text>
          ) : conversation.status === "listening" ? (
            <Text style={styles.noteText}>
              {conversation.phase === "thinking"
                ? "Thinking"
                : conversation.phase === "speaking"
                  ? "Speaking"
                  : "Listening"}
            </Text>
          ) : conversation.status === "error" && conversation.error ? (
            <Text style={styles.errorText}>{conversation.error}</Text>
          ) : null}

          <Text style={styles.privacyNote}>
            Voice conversations send your speech and relevant document passages
            to Deepgram.
          </Text>
        </View>

        {showSections ? (
          <View style={styles.sectionList}>
            {isAudiobook ? (
              chapterEntries.length === 0 ? (
                <Text style={styles.noteText}>
                  This audiobook has no chapter markers.
                </Text>
              ) : (
                chapterEntries.map((chapter, position) => (
                  <Pressable
                    key={`${chapter.start}-${chapter.title}`}
                    onPress={() => {
                      void playlist.seekTo(chapter.start);
                      setShowSections(false);
                    }}
                    style={[
                      styles.sectionRow,
                      position === currentChapterIndex
                        ? styles.sectionRowActive
                        : null,
                    ]}
                  >
                    <Text numberOfLines={2} style={styles.sectionTitle}>
                      {chapter.title}
                    </Text>
                    <Text style={styles.sectionPage}>
                      {formatTimestamp(chapter.start)}
                    </Text>
                  </Pressable>
                ))
              )
            ) : sections.length === 0 ? (
              <Text style={styles.noteText}>
                This document has no headings.
              </Text>
            ) : (
              sections.map((section) => (
                <Pressable
                  key={`${section.paragraphIndex}-${section.title}`}
                  onPress={() => {
                    jumpToParagraph(section.paragraphIndex);
                    setShowSections(false);
                  }}
                  style={[
                    styles.sectionRow,
                    section.paragraphIndex <= index &&
                    sections[sectionPosition]?.paragraphIndex ===
                      section.paragraphIndex
                      ? styles.sectionRowActive
                      : null,
                  ]}
                >
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.sectionTitle,
                      section.level > 1 ? styles.sectionIndent : null,
                    ]}
                  >
                    {section.title}
                  </Text>
                  <Text style={styles.sectionPage}>
                    Paragraph {section.paragraphIndex}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}
      </View>

      {transcriptOpen ? (
        <LinearGradient
          colors={
            scheme === "dark"
              ? ["#16210F", "#0B1410", "#2A180C"]
              : ["#F3F0E2", "#E9EEDC", "#F5E7D8"]
          }
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={styles.transcriptOverlay}
        >
          <View style={styles.transcriptTopBar}>
            <Pressable
              accessibilityLabel="Back to the player"
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setTranscriptOpen(false)}
            >
              <ChevronLeftIcon color={colors.ink} size={18} />
            </Pressable>
            <Text style={styles.transcriptTopTitle}>Transcript</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setTranscriptOpen(false)}
            >
              <Text style={styles.transcriptDone}>Done</Text>
            </Pressable>
          </View>

          <View style={styles.transcriptHead}>
            <Text numberOfLines={1} style={styles.transcriptHeadText}>
              {document.title}
              {chapterTitle ? ` · ${chapterTitle}` : ""}
            </Text>
            <Text style={styles.transcriptHeadText}>
              {Math.round(progress)}%
            </Text>
          </View>
          <ProgressBar percent={progress} />

          <ScrollView
            ref={transcriptScrollRef}
            contentContainerStyle={styles.transcriptBody}
            showsVerticalScrollIndicator={false}
          >
            {narrationLines.length === 0 ? (
              <Text style={styles.transcriptLine}>
                No transcript is saved for this audiobook.
              </Text>
            ) : (
              narrationLines.map((line, position) => {
                const lineWords = transcriptLineWords(line);

                return (
                  <Text
                    key={`${position}-${line.start}`}
                    onLayout={(event) => {
                      transcriptOffsetsRef.current[position] =
                        event.nativeEvent.layout.y;

                      if (
                        transcriptJumpPendingRef.current &&
                        position === currentLineIndex
                      ) {
                        transcriptJumpPendingRef.current = false;
                        transcriptScrollRef.current?.scrollTo({
                          y: Math.max(0, event.nativeEvent.layout.y - 80),
                          animated: false,
                        });
                      }
                    }}
                    style={styles.transcriptLine}
                  >
                    {lineWords.map((word, wordIndex) => {
                      const selected = isWordSelected(position, wordIndex);
                      const live =
                        position === currentLineIndex &&
                        word.start >= 0 &&
                        word.start <= status.currentTime + 0.01 &&
                        status.currentTime < word.end + 0.05;

                      return (
                        <Text
                          key={`${wordIndex}-${word.text}`}
                          onPress={() =>
                            handleTranscriptWord(position, wordIndex)
                          }
                          style={
                            selected
                              ? styles.transcriptWordSelected
                              : live
                                ? styles.liveWord
                                : undefined
                          }
                        >
                          {word.text}
                          {wordIndex < lineWords.length - 1 ? " " : ""}
                        </Text>
                      );
                    })}
                  </Text>
                );
              })
            )}
          </ScrollView>

          <View style={styles.transcriptFoot}>
            <View style={styles.transcriptTimes}>
              <Text style={styles.transcriptTime}>
                {formatTimestamp(status.currentTime)}
              </Text>
              <Text style={styles.transcriptTime}>
                {formatTimestamp(duration)}
              </Text>
            </View>
            <View style={styles.transcriptControls}>
              <Pressable
                accessibilityLabel={status.playing ? "Pause" : "Play"}
                accessibilityRole="button"
                onPress={togglePlayback}
                style={styles.transcriptPause}
              >
                {status.playing ? (
                  <PauseIcon color={colors.ground} size={18} />
                ) : (
                  <PlayIcon color={colors.ground} size={18} />
                )}
              </Pressable>
              <Text style={styles.transcriptCount}>
                {selectedWordCount === 0
                  ? "Tap a word, then another to select a range"
                  : `${selectedWordCount} ${
                      selectedWordCount === 1 ? "word" : "words"
                    } selected`}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={selectedWordCount === 0}
                onPress={() => setSaveNoteOpen(true)}
                style={[
                  styles.transcriptSave,
                  selectedWordCount === 0
                    ? styles.transcriptSaveDisabled
                    : null,
                ]}
              >
                <BookmarkIcon color={colors.accentInk} size={14} />
                <Text style={styles.transcriptSaveText}>Save to note</Text>
              </Pressable>
            </View>
          </View>
        </LinearGradient>
      ) : null}

      {saveNoteOpen && transcriptOpen ? (
        <SaveNoteSheet
          documentId={document.id}
          documentTitle={document.title}
          onClose={() => setSaveNoteOpen(false)}
          page={null}
          paragraphIndex={currentLineIndex + 1}
          passage={
            selectedTranscriptText() ||
            narrationLines[currentLineIndex]?.text ||
            document.title
          }
        />
      ) : null}

      <VoiceOrb
        active={conversation.active}
        onPress={() => {
          if (conversation.active) {
            conversation.stop();
            setAskSheetOpen(false);
            return;
          }

          void conversation.start();
          setAskSheetOpen(true);
        }}
      />

      {askSheetOpen ? (
        <AskSheet
          conversation={conversation}
          onEnd={() => {
            conversation.stop();
            setAskSheetOpen(false);
          }}
          onMinimize={() => setAskSheetOpen(false)}
          quote={current?.meta?.text ?? null}
        />
      ) : null}

      <AppMenu
        items={moreItems}
        onClose={() => setMoreOpen(false)}
        title={document.title}
        visible={moreOpen}
      />

      <AppMenu
        items={companionCandidates.map((candidate) => ({
          label: candidate.title,
          onPress: () => void handleAttachCompanion(candidate.id),
        }))}
        onClose={() => setCompanionOpen(false)}
        subtitle={
          companionCandidates.length === 0
            ? "Import an ebook in the Library first."
            : "Choose a document from the library."
        }
        title="Attach ebook"
        visible={companionOpen}
      />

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

export default function PlayerScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ documentId?: string | string[] }>();
  const paramDocumentId = Array.isArray(params.documentId)
    ? params.documentId[0]
    : params.documentId;
  const { documents, storageSizes } = useDocuments();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const readyDocuments = documents.filter(
    (document) =>
      document.kind === "audiobook" ||
      document.status === "narration_ready" ||
      (document.readyParagraphs ?? 0) > 0,
  );
  const activeDocumentId = paramDocumentId || selectedId;
  const selected = readyDocuments.find(
    (document) => document.id === activeDocumentId,
  );
  const clearRequestedDocument = () => {
    if (paramDocumentId) {
      router.setParams({ documentId: "" });
    }
  };

  if (selected) {
    return (
      <NarrationPlayer
        key={selected.id}
        document={selected}
        onClose={() => {
          setSelectedId(null);
          clearRequestedDocument();
        }}
      />
    );
  }

  return (
    <Screen
      title="Player"
      subtitle="Listen to prepared narration with word highlighting."
    >
      <Card>
        <Text style={styles.cardTitle}>Prepared narration</Text>
        <Text style={styles.cardText}>
          Choose a document below. Playback continues to the next paragraph
          automatically, and reading progress is restored when you return.
        </Text>
      </Card>

      {readyDocuments.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No narration yet</Text>
          <Text style={styles.cardText}>
            Prepare a document from the Library and match its words to audio. It
            appears here when it is ready.
          </Text>
        </Card>
      ) : (
        readyDocuments.map((document) => (
          <Card key={document.id} style={styles.documentCard}>
            <Text style={styles.documentTitle}>{document.title}</Text>
            <Text style={styles.documentMeta}>
              {document.kind === "audiobook"
                ? `${document.chapters?.length ?? 0} chapters`
                : `${document.readyParagraphs ?? 0} of ${
                    document.audioParagraphCount ?? 0
                  } paragraphs ready`}
              , {formatBytes(storageSizes[document.id] ?? 0)} on this phone
            </Text>
            <View style={styles.controls}>
              <ActionButton
                label="Listen"
                variant="primary"
                onPress={() => {
                  setSelectedId(document.id);
                  clearRequestedDocument();
                }}
              />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    ambientGlow: {
      position: "absolute",
      top: 0,
      left: 0,
    },
    appBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 56,
      paddingHorizontal: spacing.md2,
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
    abTitle: {
      alignItems: "center",
      gap: 3,
    },
    abEyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.accent,
    },
    abPage: {
      fontFamily: fonts.mono,
      fontSize: 9,
      letterSpacing: 0.9,
      textTransform: "uppercase",
      color: colors.faint,
    },
    stage: {
      flexGrow: 1,
      alignItems: "center",
      paddingHorizontal: spacing.md2,
      paddingTop: 2,
      paddingBottom: 14,
    },
    cover: {
      width: 200,
      height: 268,
      borderRadius: 6,
      borderTopLeftRadius: 3,
      borderBottomLeftRadius: 3,
      backgroundColor: colors.accent,
      paddingTop: 17,
      paddingHorizontal: 18,
      paddingBottom: 15,
      overflow: "hidden",
      shadowColor: colors.accent,
      shadowOpacity: 0.35,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: 24 },
      elevation: 12,
    },
    coverTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingLeft: 6,
    },
    coverTopText: {
      fontFamily: fonts.monoMedium,
      fontSize: 7.5,
      letterSpacing: 1.3,
      textTransform: "uppercase",
      color: colors.accentInk,
    },
    coverArt: {
      alignItems: "center",
      paddingTop: 16,
      paddingBottom: 2,
      opacity: 0.8,
    },
    coverTitle: {
      marginTop: "auto",
      paddingLeft: 6,
      fontFamily: fonts.display,
      fontSize: 31,
      lineHeight: 30,
      letterSpacing: -0.93,
      color: colors.accentInk,
    },
    coverFoot: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 9,
      paddingTop: 9,
      paddingLeft: 6,
      borderTopColor: "rgba(20, 18, 12, 0.28)",
      borderTopWidth: 1,
    },
    coverFootText: {
      fontFamily: fonts.monoMedium,
      fontSize: 7.5,
      letterSpacing: 1.1,
      textTransform: "uppercase",
      color: colors.accentInk,
    },
    narrating: {
      marginTop: 18,
      width: "100%",
      maxWidth: 350,
    },
    narratingEyebrow: {
      marginBottom: 8,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.faint,
    },
    narratingText: {
      fontFamily: fonts.display,
      fontSize: 18,
      lineHeight: 26.6,
      letterSpacing: -0.09,
      color: colors.muted,
      textAlign: "center",
    },
    nowWord: {
      color: colors.accent,
      fontWeight: "500",
    },
    waveBlock: {
      marginTop: 16,
      width: "100%",
      maxWidth: 350,
    },
    waveTimes: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 6,
    },
    waveTime: {
      fontFamily: fonts.mono,
      fontSize: 10,
      letterSpacing: 0.8,
      color: colors.muted,
    },
    waveTimeLeft: {
      color: colors.accent,
    },
    transport: {
      marginTop: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 28,
    },
    roundButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
    },
    pressed: {
      opacity: 0.72,
    },
    utils: {
      marginTop: "auto",
      paddingTop: 18,
      marginBottom: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
      justifyContent: "center",
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      height: 36,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderColor: colors.line,
      borderWidth: 1,
    },
    pillAsk: {
      borderColor: "rgba(201, 242, 74, 0.38)",
      backgroundColor: "rgba(201, 242, 74, 0.08)",
    },
    pillLabel: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 0.6,
      textTransform: "uppercase",
      color: colors.ink,
    },
    pillLabelAsk: {
      color: colors.accent,
    },
    noteText: {
      marginTop: spacing.sm,
      textAlign: "center",
      fontFamily: fonts.ui,
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.muted,
    },
    errorText: {
      marginTop: spacing.sm,
      textAlign: "center",
      fontFamily: fonts.ui,
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.danger,
    },
    sectionList: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 12,
      maxHeight: "62%",
      gap: 6,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
      borderTopColor: colors.line,
      borderTopWidth: 1,
      backgroundColor: colors.surface,
    },
    sectionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
      borderRadius: radii.sm,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
    },
    sectionRowActive: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    sectionTitle: {
      flex: 1,
      fontFamily: fonts.ui,
      fontSize: 13.5,
      lineHeight: 19,
      color: colors.ink,
    },
    sectionIndent: {
      marginLeft: spacing.md,
      color: colors.muted,
    },
    sectionPage: {
      fontFamily: fonts.mono,
      fontSize: 10,
      color: colors.faint,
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
    documentCard: {
      gap: spacing.xs,
    },
    documentTitle: {
      fontFamily: fonts.display,
      fontSize: 19,
      lineHeight: 24,
      color: colors.ink,
    },
    documentMeta: {
      fontFamily: fonts.mono,
      fontSize: 11,
      lineHeight: 16,
      color: colors.muted,
    },
    controls: {
      marginTop: spacing.xs,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },

    nowPlaying: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    playerContent: {
      flex: 1,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
    },
    bookTitle: {
      fontFamily: fonts.uiSemibold,
      fontSize: 34,
      lineHeight: 38,
      letterSpacing: -1,
      color: colors.ink,
    },
    bookMeta: {
      marginTop: 6,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    displayHead: {
      marginTop: spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    displayHeadText: {
      fontFamily: fonts.uiMedium,
      fontSize: 9.5,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    linesBlock: {
      flex: 1,
      justifyContent: "center",
      overflow: "hidden",
      marginTop: spacing.sm,
      gap: 30,
    },
    fixedControls: {
      flex: 0,
    },
    lineText: {
      fontFamily: fonts.ui,
      fontSize: 30,
      lineHeight: 44,
      letterSpacing: -0.6,
      color: colors.ink,
    },
    lineCurrent: {
      fontFamily: fonts.uiSemibold,
      color: colors.ink,
    },
    liveWord: {
      backgroundColor: colors.accent,
      color: colors.accentInk,
    },
    chapterRow: {
      marginTop: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    chapterCenter: {
      flex: 1,
      alignItems: "center",
      gap: 2,
    },
    chapterEyebrow: {
      fontFamily: fonts.uiMedium,
      fontSize: 9,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    chapterTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    chapterTitle: {
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      color: colors.ink,
    },
    transportRow: {
      marginTop: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
    },
    privacyNote: {
      marginTop: spacing.sm,
      fontFamily: fonts.ui,
      fontSize: 11.5,
      lineHeight: 17,
      color: colors.muted,
    },
    speedLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 20,
      color: colors.ink,
    },

    transcriptOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 28,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.sm,
    },
    transcriptTopBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 44,
    },
    transcriptTopTitle: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    transcriptDone: {
      fontFamily: fonts.uiMedium,
      fontSize: 16,
      color: colors.ink,
    },
    transcriptHead: {
      marginTop: spacing.sm,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    transcriptHeadText: {
      fontFamily: fonts.uiMedium,
      fontSize: 9.5,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    transcriptBody: {
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
      gap: 30,
    },
    transcriptLine: {
      fontFamily: fonts.uiMedium,
      fontSize: 30,
      lineHeight: 39,
      letterSpacing: -0.6,
      color: colors.ink,
    },
    transcriptWordSelected: {
      backgroundColor: colors.highlight,
    },
    transcriptLineActive: {
      backgroundColor: colors.highlight,
    },
    transcriptFoot: {
      borderTopColor: colors.line,
      borderTopWidth: 1,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      gap: spacing.sm,
    },
    transcriptTimes: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    transcriptTime: {
      fontFamily: fonts.mono,
      fontSize: 10,
      letterSpacing: 0.6,
      color: colors.muted,
    },
    transcriptControls: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm2,
    },
    transcriptPause: {
      width: 52,
      height: 52,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.ink,
    },
    transcriptCount: {
      flex: 1,
      fontFamily: fonts.ui,
      fontSize: 12.5,
      color: colors.ink,
    },
    transcriptSave: {
      height: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      paddingHorizontal: 14,
      backgroundColor: colors.accent,
    },
    transcriptSaveDisabled: {
      opacity: 0.4,
    },
    transcriptSaveText: {
      fontFamily: fonts.uiMedium,
      fontSize: 12,
      color: colors.accentInk,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
