import { Pressable, StyleSheet, Text, View } from "react-native";

import { useThemedStyles } from "@/context/ThemeContext";
import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";

type StatusNoticeProps = {
  label?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

export function StatusNotice({
  label = "Notice",
  message,
  actionLabel,
  onAction,
  compact = false,
}: StatusNoticeProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);

  return (
    <View style={[styles.notice, compact ? styles.noticeCompact : null]}>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.message, compact ? styles.messageCompact : null]}>
          {message}
        </Text>
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    notice: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.sm,
      borderRadius: radii.md,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    noticeCompact: {
      padding: spacing.sm,
    },
    copy: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    label: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    message: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 19,
      color: colors.ink,
    },
    messageCompact: {
      fontSize: 12,
      lineHeight: 17,
    },
    action: {
      height: 30,
      justifyContent: "center",
      borderRadius: 999,
      borderColor: colors.accent,
      borderWidth: 1,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 12,
    },
    actionLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 9.5,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.accent,
    },
    pressed: {
      opacity: 0.7,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
