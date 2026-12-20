import { StyleSheet, View } from "react-native";

import { radii, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type ProgressBarProps = {
  percent: number;
};

export function ProgressBar({ percent }: ProgressBarProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={styles.track}
    >
      <View style={[styles.fill, { width: `${clamped}%` }]} />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  track: {
    height: 4,
    width: "100%",
    borderRadius: radii.pill,
    overflow: "hidden",
    backgroundColor: colors.line,
  },
  fill: {
    height: "100%",
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

