import { StyleSheet, Text } from "react-native";

import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { useDocuments } from "@/context/DocumentsContext";
import { formatBytes } from "@/documents/format";
import { colors, spacing } from "@/theme";

export default function PlayerScreen() {
  const { documents, storageSizes } = useDocuments();
  const audioDocuments = documents.filter(
    (document) => document.status === "audio_ready",
  );

  return (
    <Screen
      title="Player"
      subtitle="Listen to prepared narration from this phone."
    >
      <Card>
        <Text style={styles.cardTitle}>Playback is not ready yet</Text>
        <Text style={styles.cardText}>
          Paragraph audio is saved locally. The next batch adds playback
          controls, word highlighting, and reading progress.
        </Text>
      </Card>

      {audioDocuments.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>Prepared documents</Text>
          {audioDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <Text style={styles.documentTitle}>{document.title}</Text>
              <Text style={styles.documentMeta}>
                {document.audioParagraphsReady ?? 0} paragraphs,{" "}
                {formatBytes(storageSizes[document.id] ?? 0)} on this phone
              </Text>
            </Card>
          ))}
        </>
      ) : (
        <Card>
          <Text style={styles.cardTitle}>No prepared audio</Text>
          <Text style={styles.cardText}>
            Prepare a document from the Library to see it here.
          </Text>
        </Card>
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
  sectionTitle: {
    marginTop: spacing.xs,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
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
});
