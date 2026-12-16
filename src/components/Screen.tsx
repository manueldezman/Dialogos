import { useFocusEffect } from "expo-router";
import { useCallback, type ReactNode } from "react";
import { Keyboard, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useKeyboardPadding } from "@/hooks/useKeyboardPadding";
import { colors, spacing } from "@/theme";

type ScreenProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function Screen({ title, subtitle, children }: ScreenProps) {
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
