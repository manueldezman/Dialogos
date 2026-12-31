import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { CloseCircleIcon, FilterIcon, SearchIcon } from "@/components/icons";
import { fonts, radii, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
};

export function SearchField({
  value,
  onChangeText,
  placeholder = "Search",
}: SearchFieldProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <SearchIcon color={colors.faint} size={16} />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        style={styles.input}
        value={value}
      />
      {value ? (
        <Pressable
          accessibilityLabel="Clear search"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onChangeText("")}
        >
          <CloseCircleIcon color={colors.faint} size={16} />
        </Pressable>
      ) : (
        <FilterIcon color={colors.faint} size={17} />
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    borderRadius: radii.pill,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    fontFamily: fonts.ui,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

