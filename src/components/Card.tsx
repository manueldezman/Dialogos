import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { radii, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, style }: CardProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md2,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

