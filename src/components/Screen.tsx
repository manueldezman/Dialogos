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
import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type ScreenProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  hideHeader?: boolean;
  children: ReactNode;
};

export function Screen({
  title,
  subtitle,
  onBack,
  hideHeader = false,
  children,
}: ScreenProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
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
              <Ionicons color={colors.accent} name="chevron-back" size={18} />
              <Text style={styles.backText}>Back to Library</Text>
            </Pressable>
          ) : null}
          {hideHeader ? null : (
            <>
              <Text style={styles.brand}>DIALOGOS</Text>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? (
                <Text style={styles.subtitle}>{subtitle}</Text>
              ) : null}
            </>
          )}
          <View style={[styles.body, hideHeader && styles.bodyFlush]}>
            {children}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.md2,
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
    fontFamily: fonts.uiMedium,
    fontSize: 14,
    color: colors.accent,
  },
  brand: {
    marginTop: spacing.md,
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: colors.accent,
  },
  title: {
    marginTop: spacing.sm,
    fontFamily: fonts.displayLight,
    fontSize: 38,
    lineHeight: 41,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  subtitle: {
    marginTop: spacing.sm,
    fontFamily: fonts.ui,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  body: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  bodyFlush: {
    marginTop: 0,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

