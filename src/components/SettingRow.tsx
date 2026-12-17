import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

type SettingRowProps = {
  title: string;
  sub: string;
  trail: ReactNode;
  onPress?: () => void;
};

export function SettingRow({ title, sub, trail, onPress }: SettingRowProps) {
  const content = (
    <>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <View style={styles.trail}>{trail}</View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.row}>{content}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    minWidth: 0,
    flex: 1,
  },
  title: {
    fontFamily: fonts.uiMedium,
    fontSize: 15,
    lineHeight: 19,
    color: colors.ink,
  },
  sub: {
    marginTop: 3,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  trail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
