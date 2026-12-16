import { StyleSheet, Text, View } from "react-native";

import { documentStatusLabel } from "@/documents/format";
import type { DocumentStatus } from "@/documents/types";
import { colors, radii, spacing } from "@/theme";

type DocumentStatusBadgeProps = {
  status: DocumentStatus;
};

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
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

  return (
    <View
      style={[
        styles.badge,
        isReady ? styles.readyBadge : null,
        isWorking ? styles.workingBadge : null,
        isFailed ? styles.failedBadge : null,
      ]}
    >
      <Text
        style={[
          styles.label,
          isReady ? styles.readyLabel : null,
          isWorking ? styles.workingLabel : null,
          isFailed ? styles.failedLabel : null,
        ]}
      >
        {documentStatusLabel(status)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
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
    fontSize: 12,
    fontWeight: "700",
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
