import { useEffect, useState, type ReactNode } from "react";
import { Animated, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemedStyles } from "@/context/ThemeContext";
import { useKeyboardPadding } from "@/hooks/useKeyboardPadding";
import { darkColors, lightColors, spacing, type ThemeColors } from "@/theme";

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
};

export function BottomSheet({ visible, onClose, children }: BottomSheetProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const insets = useSafeAreaInsets();
  const keyboardPadding = useKeyboardPadding();
  const [progress] = useState(() => new Animated.Value(0));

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
    outputRange: [440, 0],
  });

  return (
    <Modal
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={[styles.root, { paddingBottom: keyboardPadding }]}>
        <Animated.View style={[styles.backdrop, { opacity: progress }]}>
          <Pressable
            accessibilityLabel="Close sheet"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: insets.bottom + spacing.md,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={styles.grabber} />
          {children}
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
      backgroundColor: "rgba(0, 0, 0, 0.58)",
    },
    sheet: {
      maxHeight: "82%",
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopColor: colors.lineStrong,
      borderTopWidth: 1,
      backgroundColor: colors.raised,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.sm,
      shadowColor: "#000000",
      shadowOpacity: 0.45,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: -12 },
      elevation: 24,
    },
    grabber: {
      alignSelf: "center",
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.lineStrong,
      marginBottom: spacing.sm,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
