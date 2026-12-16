import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { Card } from "@/components/Card";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { formatBytes } from "@/documents/format";
import type { StoredDocument } from "@/documents/types";
import {
  paragraphAudioFile,
  readParagraphMeta,
  type ParagraphMeta,
} from "@/preparation/audioFiles";
import { colors, spacing } from "@/theme";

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
  const [index, setIndex] = useState(1);
  const [loaded, setLoaded] = useState<LoadedParagraph | null>(null);
  const player = useAudioPlayer(undefined, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    let active = true;

    readParagraphMeta(document.id, index)
      .then((meta) => {
        if (!active) {
          return;
        }

        if (!meta) {
          setLoaded({
            index,
            meta: null,
            error: "The saved text for this paragraph is missing.",
          });
          return;
        }

        setLoaded({ index, meta, error: null });
        player.replace({
          uri: paragraphAudioFile(document.id, index).uri,
        });
        player.setPlaybackRate(preferences.narrationSpeed);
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
  }, [document.id, index, player, preferences.narrationSpeed]);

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

  function togglePlayback() {
    if (status.playing) {
      player.pause();
      return;
    }

    if (duration > 0 && status.currentTime >= duration - 0.05) {
      void player.seekTo(0);
    }

    player.play();
  }

  function goTo(nextIndex: number) {
    if (nextIndex < 1 || nextIndex > total) {
      return;
    }

    player.pause();
    setIndex(nextIndex);
  }

  return (
    <Card style={styles.playerCard}>
      <View style={styles.playerHeader}>
        <Text style={styles.playerTitle}>{document.title}</Text>
        <Text style={styles.playerMeta}>
          Paragraph {index} of {total}
        </Text>
      </View>

      <ProgressBar percent={progress} />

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

      <View style={styles.controls}>
        <ActionButton
          label="Previous"
          disabled={index <= 1}
          onPress={() => goTo(index - 1)}
        />
        <ActionButton
          label={status.playing ? "Pause" : "Play"}
          variant="primary"
          disabled={!current || Boolean(current.error)}
          onPress={togglePlayback}
        />
        <ActionButton
          label="Next"
          disabled={index >= total}
          onPress={() => goTo(index + 1)}
        />
      </View>

      <View style={styles.controls}>
        <ActionButton label="Back to list" onPress={onClose} />
      </View>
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
          document={selected}
          onClose={() => setSelectedId(null)}
        />
      ) : (
        <>
          <Card>
            <Text style={styles.cardTitle}>Prepared narration</Text>
            <Text style={styles.cardText}>
              Choose a document below. Playback controls, background audio, and
              reading progress arrive in the next batch.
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
    fontFamily: "serif",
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
    fontFamily: "serif",
  },
  playerMeta: {
    fontSize: 13,
    color: colors.muted,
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
});
