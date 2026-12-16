import { StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { colors, spacing } from "@/theme";

const stages = [
  "Document processing and Markdown",
  "Paragraph audio generation",
  "Word timestamp processing",
];

export default function PreparationScreen() {
  return (
    <Screen
      title="Preparation"
      subtitle="Dialogos prepares every paragraph before narration starts."
    >
      <Card>
        <Text style={styles.cardTitle}>Nothing in preparation</Text>
        <Text style={styles.cardText}>
          Import a PDF to start. Dialogos prepares each paragraph and saves the
          audio and timestamps on this phone.
        </Text>
        <View style={styles.stageList}>
          {stages.map((stage) => (
            <View key={stage} style={styles.stageRow}>
              <View style={styles.dot} />
              <Text style={styles.stageText}>{stage}</Text>
              <Text style={styles.stageStatus}>Waiting</Text>
            </View>
          ))}
        </View>
      </Card>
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
  stageList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  stageText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  stageStatus: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
});
