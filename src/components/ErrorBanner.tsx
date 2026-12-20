import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, radii, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type ErrorBannerProps = {
  message: string;
  onDismiss?: () => void;
};

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <View style={styles.banner}>
      <Text style={styles.message}>{message}</Text>
      {onDismiss ? (
        <Pressable
          accessibilityRole="button"
          onPress={onDismiss}
          style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
        >
          <Text style={styles.dismissLabel}>Dismiss</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    padding: spacing.md,
  },
  message: {
    flex: 1,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
    color: colors.danger,
  },
  dismiss: {
    paddingTop: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  dismissLabel: {
    fontFamily: fonts.uiMedium,
    fontSize: 13,
    color: colors.danger,
    textDecorationLine: "underline",
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

