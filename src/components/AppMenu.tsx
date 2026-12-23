import { useEffect, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

export type AppMenuItem = {
  label: string;
  onPress: () => void;
  tone?: "default" | "danger" | "accent";
};

type AppMenuProps = {
  visible: boolean;
  title?: string;
  subtitle?: string;
  items: AppMenuItem[];
  onClose: () => void;
};

export function AppMenu({
  visible,
  title,
  subtitle,
  items,
  onClose,
}: AppMenuProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      Animated.spring(progress, {
        toValue: 1,
        useNativeDriver: true,
        stiffness: 246,
        damping: 31,
        mass: 1,
      }).start();
      return;
    }

    progress.setValue(0);
  }, [progress, visible]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [44, 0],
  });

  return (
    <Modal
      animationType="none"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: progress }]}>
          <Pressable
            accessibilityLabel="Close menu"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
          {title ? (
            <Text numberOfLines={2} style={styles.title}>
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.items}>
            {items.map((item, index) => (
              <Pressable
                accessibilityRole="button"
                key={`${item.label}-${index}`}
                onPress={() => {
                  onClose();
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.item,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.itemLabel,
                    item.tone === "danger"
                      ? styles.danger
                      : item.tone === "accent"
                        ? styles.accent
                        : null,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "flex-end",
    },
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.6)",
    },
    sheet: {
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderColor: colors.line,
      borderWidth: 1,
      borderBottomWidth: 0,
      backgroundColor: colors.surface,
      paddingTop: spacing.md2,
      paddingHorizontal: spacing.md2,
      paddingBottom: 34,
      gap: spacing.sm2,
    },
    title: {
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 26,
      color: colors.ink,
    },
    subtitle: {
      fontFamily: fonts.ui,
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.muted,
    },
    items: {
      marginTop: spacing.xs,
      borderRadius: radii.md,
      borderColor: colors.line,
      borderWidth: 1,
      overflow: "hidden",
    },
    item: {
      paddingVertical: 15,
      paddingHorizontal: 16,
      borderBottomColor: colors.line,
      borderBottomWidth: StyleSheet.hairlineWidth,
      backgroundColor: colors.raised,
    },
    pressed: {
      opacity: 0.7,
    },
    itemLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 15,
      color: colors.ink,
    },
    danger: {
      color: colors.danger,
    },
    accent: {
      color: colors.accent,
    },
    cancel: {
      alignItems: "center",
      paddingVertical: 13,
    },
    cancelLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 14,
      color: colors.muted,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
