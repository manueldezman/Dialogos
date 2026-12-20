import { StyleSheet, Text, View } from "react-native";

import { documentStatusLabel } from "@/documents/format";
import type { DocumentStatus } from "@/documents/types";
import { fonts, radii, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type DocumentStatusBadgeProps = {
  status: DocumentStatus;
};

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const isReady =
    status === "markdown_ready" ||
    status === "audio_ready" ||
    status === "narration_ready";
  const isWorking =
    status === "extracting" ||
    status === "preparing_audio" ||
    status === "preparing_timestamps";
  const isFailed =
    status === "extraction_failed" ||
    status === "audio_failed" ||
    status === "timestamps_failed";
  const tone = isReady
    ? styles.readyBadge
    : isWorking
      ? styles.workingBadge
      : isFailed
        ? styles.failedBadge
        : null;
  const labelTone = isReady
    ? styles.readyLabel
    : isWorking
      ? styles.workingLabel
      : isFailed
        ? styles.failedLabel
        : null;

  return (
    <View style={[styles.badge, tone]}>
      <View
        style={[
          styles.dot,
          isReady ? styles.readyDot : null,
          isWorking ? styles.workingDot : null,
          isFailed ? styles.failedDot : null,
        ]}
      />
      <Text style={[styles.label, labelTone]}>
        {documentStatusLabel(status)}
      </Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.raised,
    paddingHorizontal: 10,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.muted,
  },
  readyDot: {
    backgroundColor: colors.accent,
  },
  workingDot: {
    backgroundColor: colors.accent,
  },
  failedDot: {
    backgroundColor: colors.danger,
  },
  readyBadge: {
    backgroundColor: colors.accentSoft,
  },
  workingBadge: {
    backgroundColor: colors.accentSoft,
  },
  failedBadge: {
    backgroundColor: colors.dangerSoft,
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.muted,
  },
  readyLabel: {
    color: colors.accent,
  },
  workingLabel: {
    color: colors.accent,
  },
  failedLabel: {
    color: colors.danger,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

