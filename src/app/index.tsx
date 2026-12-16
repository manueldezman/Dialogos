import { StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Screen } from "@/components/Screen";
import { usePreferences } from "@/context/PreferencesContext";
import { colors, spacing } from "@/theme";

const introPoints = [
  "Import a PDF. Dialogos turns it into clean Markdown.",
  "Listen to a cloned voice narrate the document with word highlighting.",
  "Ask questions about any part of the document, then return to the exact word.",
];

export default function LibraryScreen() {
  const { preferences, updatePreferences } = usePreferences();

  if (!preferences.hasSeenIntro) {
    return (
      <Screen
        title="Welcome to Dialogos"
        subtitle="Turn PDF documents into narrated reading with a cloned voice."
      >
        <Card style={styles.introCard}>
          {introPoints.map((point, index) => (
            <View key={point} style={styles.pointRow}>
              <Text style={styles.pointNumber}>{index + 1}</Text>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
        </Card>
        <PrimaryButton
          label="Open Library"
          onPress={() => updatePreferences({ hasSeenIntro: true })}
        />
        <Text style={styles.note}>
          Dialogos does not require an account or a sign-in.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      title="Library"
      subtitle="Your imported documents stay on this phone."
    >
      <Card>
        <Text style={styles.cardTitle}>No documents yet</Text>
        <Text style={styles.cardText}>
          PDF import arrives in the next batch. After import, each document
          appears here with its preparation status.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  introCard: {
    gap: spacing.md,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  pointNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: "hidden",
    textAlign: "center",
    lineHeight: 28,
    fontSize: 14,
    fontWeight: "700",
    color: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  pointText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  note: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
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
});
