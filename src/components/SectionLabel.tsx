import { StyleSheet, Text, View } from "react-native";

import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useThemedStyles } from "@/context/ThemeContext";

type SectionLabelProps = {
  label: string;
};

export function SectionLabel({ label }: SectionLabelProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.line} />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm2,
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.muted,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

