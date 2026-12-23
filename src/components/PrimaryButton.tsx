import { Animated, Pressable, StyleSheet, Text } from "react-native";

import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";
import { usePressScale } from "@/hooks/usePressScale";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: PrimaryButtonProps) {
  const { scale, pressIn, pressOut } = usePressScale();
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        style={({ pressed }) => [
          styles.button,
          pressed && !disabled && styles.buttonPressed,
          disabled && styles.buttonDisabled,
        ]}
      >
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.pill,
      backgroundColor: colors.accent,
      paddingHorizontal: spacing.lg,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    buttonDisabled: {
      opacity: 0.4,
    },
    label: {
      fontFamily: fonts.uiMedium,
      fontSize: 15,
      color: colors.accentInk,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
