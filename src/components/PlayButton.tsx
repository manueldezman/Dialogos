import { Animated, Pressable, StyleSheet, View } from "react-native";

import { PauseIcon, PlayIcon } from "@/components/icons";
import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";
import { usePressScale } from "@/hooks/usePressScale";

type PlayButtonProps = {
  playing?: boolean;
  size?: "sm" | "md" | "lg";
  onPress: () => void;
};

const DIMENSIONS = {
  sm: 40,
  md: 54,
  lg: 72,
};

export function PlayButton({
  playing = false,
  size = "md",
  onPress,
}: PlayButtonProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const dimension = DIMENSIONS[size];
  const { scale, pressIn, pressOut } = usePressScale(0.94);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityLabel={playing ? "Pause" : "Play"}
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        style={({ pressed }) => [
          styles.button,
          { width: dimension, height: dimension, borderRadius: dimension / 2 },
          pressed && styles.pressed,
        ]}
      >
        {size === "lg" ? <View style={styles.ring} /> : null}
        {playing ? (
          <PauseIcon color={colors.accentInk} size={dimension * 0.42} />
        ) : (
          <PlayIcon color={colors.accentInk} size={dimension * 0.42} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
    },
    pressed: {
      opacity: 0.82,
    },
    ring: {
      position: "absolute",
      top: -10,
      left: -10,
      right: -10,
      bottom: -10,
      borderRadius: 999,
      borderColor: colors.accent,
      borderWidth: 1,
      opacity: 0.35,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
