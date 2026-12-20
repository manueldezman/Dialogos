import { Pressable, StyleSheet, View } from "react-native";

import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type ToggleProps = {
  on: boolean;
  onPress: () => void;
  label: string;
};

export function Toggle({ on, onPress, label }: ToggleProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.track, on ? styles.trackOn : null]}
    >
      <View style={[styles.knob, on ? styles.knobOn : null]} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  track: {
    width: 46,
    height: 28,
    justifyContent: "center",
    borderRadius: 999,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    padding: 3,
  },
  trackOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.muted,
  },
  knobOn: {
    transform: [{ translateX: 18 }],
    backgroundColor: colors.accentInk,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

