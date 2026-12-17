import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radii, spacing } from "@/theme";

type ErrorBannerProps = {
  message: string;
  onDismiss?: () => void;
};

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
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

const styles = StyleSheet.create({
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
