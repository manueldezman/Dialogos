import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { DocumentIcon } from "@/components/icons";
import { colors, fonts } from "@/theme";

type DocRowProps = {
  title: string;
  meta: string;
  trail?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
};

export function DocRow({
  title,
  meta,
  trail,
  onPress,
  onLongPress,
}: DocRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onLongPress={onLongPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.cover}>
        <DocumentIcon color={colors.accent} />
      </View>
      <View style={styles.body}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.meta}>
          {meta}
        </Text>
      </View>
      <View style={styles.trail}>{trail}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  cover: {
    width: 44,
    height: 56,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
  },
  body: {
    minWidth: 0,
    flex: 1,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 23,
    letterSpacing: -0.19,
    color: colors.ink,
  },
  meta: {
    marginTop: 4,
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.11,
    color: colors.muted,
  },
  trail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    minWidth: 64,
  },
});
