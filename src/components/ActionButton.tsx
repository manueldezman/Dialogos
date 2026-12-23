import { Animated, Pressable, StyleSheet, Text } from "react-native";

import {
  fonts,
  radii,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";
import { usePressScale } from "@/hooks/usePressScale";

type ActionButtonVariant = "primary" | "secondary" | "danger" | "ghost";

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ActionButtonVariant;
  disabled?: boolean;
};

export function ActionButton({
  label,
  onPress,
  variant = "secondary",
  disabled = false,
}: ActionButtonProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const primary = variant === "primary";
  const { scale, pressIn, pressOut } = usePressScale();
  const danger = variant === "danger";
  const ghost = variant === "ghost";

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
          ghost ? styles.ghostButton : null,
          danger ? styles.dangerButton : null,
          primary ? styles.primaryButton : null,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <Text
          style={[
            styles.label,
            ghost ? styles.ghostLabel : null,
            danger ? styles.dangerLabel : null,
            primary ? styles.primaryLabel : null,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    button: {
      minHeight: 42,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.pill,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.raised,
      paddingHorizontal: 18,
    },
    ghostButton: {
      borderColor: "transparent",
      backgroundColor: "transparent",
    },
    primaryButton: {
      borderColor: colors.accent,
      backgroundColor: colors.accent,
    },
    dangerButton: {
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
    },
    pressed: {
      opacity: 0.8,
    },
    disabled: {
      opacity: 0.4,
    },
    label: {
      fontFamily: fonts.uiMedium,
      fontSize: 14,
      color: colors.ink,
    },
    ghostLabel: {
      color: colors.muted,
    },
    primaryLabel: {
      color: colors.accentInk,
    },
    dangerLabel: {
      color: colors.danger,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
