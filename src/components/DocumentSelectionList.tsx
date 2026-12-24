import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProgressBar } from "@/components/ProgressBar";
import { useThemedStyles } from "@/context/ThemeContext";
import {
  fonts,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";

export type SelectionRow = {
  id: string;
  title: string;
  meta: string;
  action: string;
  onPress: () => void;
  progressPercent?: number;
  progressLabel?: string;
};

type DocumentSelectionListProps = {
  title: string;
  rows: SelectionRow[];
  emptyText: string;
};

export function DocumentSelectionList({
  title,
  rows,
  emptyText,
}: DocumentSelectionListProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topline}>
          <Text style={styles.brand}>DIALOGOS</Text>
        </View>

        <Text style={styles.title}>{title}</Text>

        <View style={styles.list}>
          {rows.length === 0 ? (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>{emptyText}</Text>
            </View>
          ) : (
            rows.map((row, index) => (
              <View
                key={row.id}
                style={[styles.row, index === 0 && styles.rowFirst]}
              >
                <View style={styles.rowMain}>
                  <View style={styles.rowCopy}>
                    <Text numberOfLines={2} style={styles.rowTitle}>
                      {row.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.rowMeta}>
                      {row.meta}
                    </Text>
                    {row.progressLabel ? (
                      <View style={styles.progressBlock}>
                        <ProgressBar percent={row.progressPercent ?? 0} />
                        <Text style={styles.progressLabel}>
                          {row.progressLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={row.onPress}
                    style={({ pressed }) => [
                      styles.action,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.actionLabel}>{row.action}</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
          <View style={styles.bottomRule} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    content: {
      paddingHorizontal: 22,
      paddingBottom: spacing.xl,
    },
    topline: {
      paddingTop: spacing.sm,
      minHeight: 34,
      justifyContent: "flex-end",
    },
    brand: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 2,
      color: colors.muted,
    },
    title: {
      marginTop: spacing.md,
      marginBottom: 20,
      fontFamily: fonts.uiSemibold,
      fontSize: 26,
      lineHeight: 30,
      letterSpacing: -0.8,
      color: colors.ink,
    },
    list: {
      width: "100%",
    },
    row: {
      borderTopColor: colors.line,
      borderTopWidth: 1,
      paddingVertical: 20,
    },
    rowFirst: {
      borderTopColor: colors.line,
    },
    rowMain: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 14,
    },
    rowCopy: {
      flex: 1,
      minWidth: 0,
      paddingTop: 1,
    },
    rowTitle: {
      fontFamily: fonts.display,
      fontSize: 20,
      lineHeight: 24,
      letterSpacing: -0.2,
      color: colors.ink,
    },
    rowMeta: {
      marginTop: 8,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      lineHeight: 13,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    progressBlock: {
      marginTop: 16,
      gap: 8,
      width: 146,
    },
    progressLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 9,
      lineHeight: 12,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    action: {
      width: 84,
      height: 40,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
      marginTop: 7,
    },
    actionLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 12,
      lineHeight: 16,
      color: colors.accentInk,
    },
    pressed: {
      opacity: 0.82,
    },
    emptyRow: {
      borderTopColor: colors.line,
      borderTopWidth: 1,
      paddingVertical: 24,
    },
    emptyText: {
      fontFamily: fonts.ui,
      fontSize: 14,
      lineHeight: 21,
      color: colors.muted,
    },
    bottomRule: {
      borderTopColor: colors.line,
      borderTopWidth: 1,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
