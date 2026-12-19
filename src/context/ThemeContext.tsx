import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { processColor, StyleSheet, useColorScheme, View } from "react-native";

import {
  darkColors,
  lightColors,
  resolveThemeColor,
  setActiveTheme,
  type ThemeColors,
  type ThemeScheme,
} from "@/theme";

export type ThemePreference = "system" | "light" | "dark";

type ThemeContextValue = {
  scheme: ThemeScheme;
  colors: ThemeColors;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const STORAGE_KEY = "@dialogos/theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

const COLOR_PROPERTIES = [
  "color",
  "backgroundColor",
  "borderColor",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "borderStartColor",
  "borderEndColor",
  "shadowColor",
  "textDecorationColor",
  "tintColor",
  "overlayColor",
];

// Keep the default color processing, but remap design token values to the
// active theme first. StyleSheet values are created once at module load, so
// this is what lets static styles follow a theme change.
for (const property of COLOR_PROPERTIES) {
  StyleSheet.setStyleAttributePreprocessor(property, (value: unknown) =>
    typeof value === "string" ? processColor(resolveThemeColor(value)) : value,
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (active && (raw === "system" || raw === "light" || raw === "dark")) {
          setPreferenceState(raw);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const scheme: ThemeScheme =
    preference === "system"
      ? systemScheme === "light"
        ? "light"
        : "dark"
      : preference;

  setActiveTheme(scheme);

  const value = useMemo(
    () => ({
      scheme,
      colors: scheme === "light" ? lightColors : darkColors,
      preference,
      setPreference,
    }),
    [preference, scheme, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View key={scheme} style={{ flex: 1 }}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }

  return context;
}
