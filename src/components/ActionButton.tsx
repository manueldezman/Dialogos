import { Pressable, StyleSheet, Text } from "react-native";

import { colors, radii } from "@/theme";

type ActionButtonVariant = "primary" | "secondary" | "danger";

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
  const primary = variant === "primary";
  const danger = variant === "danger";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        danger ? styles.dangerButton : null,
        primary ? styles.primaryButton : null,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          danger ? styles.dangerLabel : null,
          primary ? styles.primaryLabel : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
    borderColor: colors.accent,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  primaryButton: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  dangerButton: {
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.accent,
  },
  primaryLabel: {
    color: colors.surface,
  },
  dangerLabel: {
    color: colors.danger,
  },
});
