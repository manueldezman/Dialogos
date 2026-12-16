import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, type ReactNode } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useKeyboardPadding } from "@/hooks/useKeyboardPadding";
import { colors, spacing } from "@/theme";

type ScreenProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
};

export function Screen({ title, subtitle, onBack, children }: ScreenProps) {
  const keyboardPadding = useKeyboardPadding();

  useFocusEffect(
    useCallback(() => {
      return () => {
        Keyboard.dismiss();
      };
    }, []),
  );

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safeArea, { paddingBottom: keyboardPadding }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={onBack}
              style={styles.backButton}
            >
              <Ionicons
                color={colors.accent}
                name="chevron-back"
                size={18}
              />
              <Text style={styles.backText}>Back to Library</Text>
            </Pressable>
          ) : null}
          <Text style={styles.brand}>DIALOGOS</Text>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  backButton: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
  },
  backText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
  brand: {
    marginTop: spacing.md,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2.4,
    color: colors.accent,
  },
  title: {
    marginTop: spacing.sm,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "700",
    color: colors.text,
    fontFamily: "serif",
  },
  subtitle: {
    marginTop: spacing.sm,
    fontSize: 16,
    lineHeight: 24,
    color: colors.muted,
  },
  body: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
});
