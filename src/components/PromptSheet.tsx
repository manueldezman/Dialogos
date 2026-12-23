import { useEffect, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ActionButton } from "@/components/ActionButton";
import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type PromptSheetProps = {
  visible: boolean;
  eyebrow?: string;
  title: string;
  placeholder?: string;
  initialValue?: string;
  submitLabel?: string;
  multiline?: boolean;
  onSubmit: (value: string) => void;
  onClose: () => void;
};

export function PromptSheet({
  visible,
  eyebrow = "Edit",
  title,
  placeholder,
  initialValue = "",
  submitLabel = "Save",
  multiline = false,
  onSubmit,
  onClose,
}: PromptSheetProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const [value, setValue] = useState(initialValue);
  const [progress] = useState(() => new Animated.Value(0));
  const canSubmit = value.trim().length > 0;

  useEffect(() => {
    if (!visible) {
      progress.setValue(0);
      return;
    }

    Animated.spring(progress, {
      toValue: 1,
      useNativeDriver: true,
      stiffness: 246,
      damping: 31,
      mass: 1,
    }).start();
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
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <TextInput
          autoFocus
          multiline={multiline}
          onChangeText={setValue}
          placeholder={placeholder}
          placeholderTextColor={colors.faint}
          selectionColor={colors.accent}
          style={[styles.input, multiline ? styles.inputMultiline : null]}
          textAlignVertical={multiline ? "top" : "center"}
          value={value}
        />
        <View style={styles.actions}>
          <ActionButton
            disabled={!canSubmit}
            label={submitLabel}
            variant="primary"
            onPress={() => {
              if (!canSubmit) {
                return;
              }

              onSubmit(value.trim());
            }}
          />
          <ActionButton label="Cancel" onPress={onClose} />
        </View>
      </Animated.View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.6)",
    },
    sheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      gap: spacing.sm2,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderColor: colors.line,
      borderWidth: 1,
      borderBottomWidth: 0,
      backgroundColor: colors.surface,
      padding: spacing.md2,
      paddingBottom: spacing.xl,
    },
    eyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 9,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.accent,
    },
    title: {
      fontFamily: fonts.display,
      fontSize: 23,
      lineHeight: 27,
      color: colors.ink,
    },
    input: {
      height: 48,
      borderRadius: radii.sm,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.raised,
      paddingHorizontal: 14,
      fontFamily: fonts.ui,
      fontSize: 14,
      color: colors.ink,
    },
    inputMultiline: {
      height: 120,
      paddingTop: 12,
      paddingBottom: 12,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
