import {
  setAudioModeAsync,
  useAudioPlaylist,
  useAudioPlaylistStatus,
} from "expo-audio";
import Constants, { AppOwnership } from "expo-constants";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { Card } from "@/components/Card";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import {
  AgentAudioWebView,
  type AgentAudioEngineHandle,
} from "@/conversation/AgentAudioWebView";
import { useVoiceConversation } from "@/conversation/useVoiceConversation";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { formatBytes } from "@/documents/format";
import { readMarkdown } from "@/documents/files";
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
import { colors, fonts, radii, spacing } from "@/theme";

type LoadedParagraph = {
  index: number;
  meta: ParagraphMeta | null;
  error: string | null;
};

function LoadingText() {
  return <Text style={styles.loadingText}>Loading paragraph</Text>;
}

function NarrationPlayer({
  document,
  onClose,
}: {
  document: StoredDocument;
  onClose: () => void;
}) {
  const { preferences } = usePreferences();
  const total = document.audioParagraphCount ?? 0;
  const sources = useMemo(() => {
    const list: { uri: string }[] = [];

    for (let position = 1; position <= total; position += 1) {
      list.push({ uri: paragraphAudioFile(document.id, position).uri });
    }

    return list;
  }, [document.id, total]);
  const playlist = useAudioPlaylist({ sources, updateInterval: 100 });
  const status = useAudioPlaylistStatus(playlist);
  const index = Math.min(
    Math.max(1, status.currentIndex + 1),
    Math.max(1, total),
  );
  const [loaded, setLoaded] = useState<LoadedParagraph | null>(null);
  const [paragraphs, setParagraphs] = useState<NarrationParagraph[]>([]);
  const [showSections, setShowSections] = useState(false);
  const pendingSeekRef = useRef<number | null>(null);
  const restoredRef = useRef(false);
  const latestRef = useRef({ index: 1, time: 0 });
  const lastSaveRef = useRef(0);
  const wasPlayingRef = useRef(false);
  const paragraphScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);

  useEffect(() => {
    let active = true;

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
  }, [document.id, index]);

  useEffect(() => {
    let active = true;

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
  }, [document.id]);

  useEffect(() => {
    let active = true;

    loadReadingProgress(document.id)
      .then((progress) => {
        if (!active) {
          return;
        }

        if (progress) {
          const target = Math.min(
            Math.max(0, progress.paragraphIndex - 1),
            Math.max(0, total - 1),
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
  }, [document.id, playlist, total]);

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
        }

        wasPlayingRef.current = next.playing;
      },
    );

    return () => subscription.remove();
  }, [document.id, playlist]);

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
    if (Constants.appOwnership === AppOwnership.Expo) {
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

  const sections = useMemo(() => documentSections(paragraphs), [paragraphs]);
  const current = loaded?.index === index ? loaded : null;
  const words = current?.meta?.words ?? [];
  const activeWordIndex = (() => {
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
    .slice(0, Math.max(0, activeWordIndex))
    .reduce((sum, word) => sum + word.text.length + 1, 0);
  const totalCharacters = words.reduce(
    (sum, word) => sum + word.text.length + 1,
    1,
  );

  useEffect(() => {
    if (activeWordIndex < 0) {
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
  }, [activeWordIndex, characterOffset, totalCharacters]);

  const sectionPosition = (() => {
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
      sectionTitle:
        sectionPosition >= 0 ? sections[sectionPosition].title : null,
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

    playlist.skipTo(Math.min(Math.max(0, target - 1), Math.max(0, total - 1)));
  }

  function togglePlayback() {
    if (status.playing) {
      playlist.pause();
      return;
    }

    playlist.play();
  }

  function stopPlayback() {
    playlist.pause();
    playlist.skipTo(0);
    void playlist.seekTo(0);
  }

  function goToPreviousSection() {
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
    const next = sections[sectionPosition + 1];

    if (next) {
      jumpToParagraph(next.paragraphIndex);
    }
  }

  return (
    <Card style={styles.playerCard}>
      <View style={styles.playerHeader}>
        <Text style={styles.playerTitle}>{document.title}</Text>
        <Text style={styles.playerMeta}>
          Paragraph {index} of {total}
          {status.playing ? " · Playing" : ""}
        </Text>
      </View>

      <ProgressBar percent={progress} />

      <ScrollView
        ref={paragraphScrollRef}
        nestedScrollEnabled
        onContentSizeChange={(_width, height) => {
          contentHeightRef.current = height;
        }}
        onLayout={(event) => {
          viewportHeightRef.current = event.nativeEvent.layout.height;
        }}
        style={styles.paragraphScroll}
      >
        <View style={styles.paragraphBox}>
          {current?.error ? (
            <Text style={styles.errorText}>{current.error}</Text>
          ) : !current ? (
            <LoadingText />
          ) : words.length > 0 ? (
            <Text style={styles.paragraph}>
              {words.map((word, position) => (
                <Text
                  key={`${position}-${word.text}`}
                  style={
                    position === activeWordIndex ? styles.activeWord : undefined
                  }
                >
                  {word.text}
                  {position < words.length - 1 ? " " : ""}
                </Text>
              ))}
            </Text>
          ) : (
            <Text style={styles.paragraph}>{current.meta?.text}</Text>
          )}
        </View>
      </ScrollView>

      <View style={styles.controls}>
        <ActionButton label="Previous section" onPress={goToPreviousSection} />
        <ActionButton label="Next section" onPress={goToNextSection} />
      </View>

      <View style={styles.controls}>
        <ActionButton
          label="Previous"
          disabled={index <= 1}
          onPress={() => jumpToParagraph(index - 1)}
        />
        <ActionButton
          label={status.playing ? "Pause" : "Play"}
          variant="primary"
          onPress={togglePlayback}
        />
        <ActionButton
          label="Next"
          disabled={index >= total}
          onPress={() => jumpToParagraph(index + 1)}
        />
        <ActionButton label="Stop" variant="danger" onPress={stopPlayback} />
      </View>

      <View style={styles.controls}>
        <ActionButton
          label={showSections ? "Hide contents" : "Table of contents"}
          onPress={() => setShowSections((visible) => !visible)}
        />
        <ActionButton
          label={conversation.active ? "End conversation" : "Ask by voice"}
          variant={conversation.active ? "danger" : "primary"}
          onPress={() => {
            if (conversation.active) {
              conversation.stop();
            } else {
              void conversation.start();
            }
          }}
        />
        <ActionButton label="Back to list" onPress={onClose} />
      </View>

      {conversation.status === "connecting" ? (
        <Text style={styles.loadingText}>Connecting to the voice agent</Text>
      ) : conversation.status === "listening" ? (
        <Text style={styles.loadingText}>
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
        Voice conversations send your speech and relevant document passages to
        Deepgram.
      </Text>

      {conversation.active ? (
        <AgentAudioWebView
          ref={audioEngineRef}
          onPcm={conversation.sendMicAudio}
          onMicError={conversation.reportMicError}
        />
      ) : null}

      {showSections ? (
        <View style={styles.sectionList}>
          {sections.length === 0 ? (
            <Text style={styles.loadingText}>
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
    </Card>
  );
}

export default function PlayerScreen() {
  const { documents, storageSizes } = useDocuments();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const readyDocuments = documents.filter(
    (document) => document.status === "narration_ready",
  );
  const selected = readyDocuments.find(
    (document) => document.id === selectedId,
  );

  return (
    <Screen
      title="Player"
      subtitle="Listen to prepared narration with word highlighting."
    >
      {selected ? (
        <NarrationPlayer
          key={selected.id}
          document={selected}
          onClose={() => setSelectedId(null)}
        />
      ) : (
        <>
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
                Prepare a document from the Library and match its words to
                audio. It appears here when it is ready.
              </Text>
            </Card>
          ) : (
            readyDocuments.map((document) => (
              <Card key={document.id} style={styles.documentCard}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <Text style={styles.documentMeta}>
                  {document.audioParagraphCount ?? 0} paragraphs,{" "}
                  {formatBytes(storageSizes[document.id] ?? 0)} on this phone
                </Text>
                <View style={styles.controls}>
                  <ActionButton
                    label="Listen"
                    variant="primary"
                    onPress={() => setSelectedId(document.id)}
                  />
                </View>
              </Card>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  cardText: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
  },
  documentCard: {
    gap: spacing.xs,
  },
  documentTitle: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "700",
    color: colors.text,
    fontFamily: fonts.display,
  },
  documentMeta: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  playerCard: {
    gap: spacing.md,
  },
  playerHeader: {
    gap: spacing.xs,
  },
  playerTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "700",
    color: colors.text,
    fontFamily: fonts.display,
  },
  playerMeta: {
    fontSize: 13,
    color: colors.muted,
  },
  paragraphScroll: {
    maxHeight: 280,
  },
  paragraphBox: {
    borderRadius: 12,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
  paragraph: {
    fontSize: 18,
    lineHeight: 30,
    color: colors.text,
  },
  activeWord: {
    backgroundColor: colors.accentSoft,
    color: colors.accent,
    fontWeight: "700",
  },
  loadingText: {
    fontSize: 14,
    color: colors.muted,
  },
  privacyNote: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.danger,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  sectionList: {
    gap: spacing.xs,
  },
  sectionRow: {
    borderRadius: radii.sm,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  sectionRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  sectionTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    color: colors.text,
  },
  sectionIndent: {
    marginLeft: spacing.md,
  },
  sectionPage: {
    fontSize: 12,
    color: colors.muted,
  },
});
