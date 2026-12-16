import { Link } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { colors, spacing } from "@/theme";

export default function ReaderScreen() {
  return (
    <Screen
      title="Reader"
      subtitle="Read the document and follow the highlighted word."
    >
      <Card>
        <Text style={styles.cardTitle}>No document open</Text>
        <Text style={styles.cardText}>
          Open a document from the Library after PDF import is ready. The
          Reader will show Markdown, the table of contents, and playback
          controls.
        </Text>
        <Link href="/" style={styles.link}>
          Go to Library
        </Link>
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
  link: {
    marginTop: spacing.md,
    fontSize: 15,
    fontWeight: "700",
    color: colors.accent,
    textDecorationLine: "underline",
  },
});
