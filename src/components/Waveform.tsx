import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

const HEIGHTS = [
  22, 38, 54, 30, 72, 88, 46, 64, 34, 58, 92, 70, 44, 82, 60, 36, 76, 52, 90,
  66, 40, 86, 56, 74, 30, 68, 48, 80, 42, 62, 50, 28, 70, 44, 58, 34,
];

type WaveformProps = {
  percent: number;
};

export function Waveform({ percent }: WaveformProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(100, percent));
  const [scales] = useState(() =>
    HEIGHTS.map(() => new Animated.Value(1)),
  );

  useEffect(() => {
    const animations = scales.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay((index % 12) * 70),
          Animated.timing(value, {
            toValue: 0.5,
            duration: 750,
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 1,
            duration: 750,
            useNativeDriver: true,
          }),
        ]),
      ),
    );

    animations.forEach((animation) => animation.start());

    return () => animations.forEach((animation) => animation.stop());
  }, [scales]);

  return (
    <View accessibilityLabel="Audio progress waveform" style={styles.wave}>
      {HEIGHTS.map((height, index) => {
        const played = (index / HEIGHTS.length) * 100 <= clamped;

        return (
          <Animated.View
            key={index}
            style={[
              styles.bar,
              {
                height: `${height}%`,
                backgroundColor: played ? colors.accent : colors.line,
                transform: [{ scaleY: scales[index] }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  wave: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    width: "100%",
    height: 56,
  },
  bar: {
    flex: 1,
    minWidth: 2,
    borderRadius: 999,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

