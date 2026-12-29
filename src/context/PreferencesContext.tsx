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
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

export type Preferences = {
  narrationSpeed: number;
  narrationVoiceId: string;
  narrationVoiceSampleUri: string | null;
  narrationVoiceSampleName: string;
  conversationVoiceId: string;
  ttsServerUrl: string;
  deepgramApiKey: string;
  explainServerUrl: string;
  explainModel: string;
  explainApiKey: string;
  resumeWhereLeftOff: boolean;
  hasSeenIntro: boolean;
  hasCompletedSetup: boolean;
};

export const defaultPreferences: Preferences = {
  narrationSpeed: 1,
  narrationVoiceId: "default",
  narrationVoiceSampleUri: null,
  narrationVoiceSampleName: "Default voice",
  conversationVoiceId: "",
  ttsServerUrl: "",
  deepgramApiKey: "",
  explainServerUrl: "https://openrouter.ai/api/v1",
  explainModel: "",
  explainApiKey: "",
  resumeWhereLeftOff: true,
  hasSeenIntro: false,
  hasCompletedSetup: false,
};

const STORAGE_KEY = "@dialogos/preferences";
const MIN_SPEED = 0.75;
const MAX_SPEED = 2;

type PreferencesContextValue = {
  preferences: Preferences;
  updatePreferences: (patch: Partial<Preferences>) => void;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function clampSpeed(value: unknown): number {
  const speed =
    typeof value === "number" && Number.isFinite(value)
      ? value
      : defaultPreferences.narrationSpeed;

  return Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
}

function normalizePreferences(raw: unknown): Preferences {
  if (!raw || typeof raw !== "object") {
    return defaultPreferences;
  }

  const value = raw as Partial<Record<keyof Preferences, unknown>>;

  return {
    narrationSpeed: clampSpeed(value.narrationSpeed),
    narrationVoiceId:
      typeof value.narrationVoiceId === "string"
        ? value.narrationVoiceId
        : defaultPreferences.narrationVoiceId,
    narrationVoiceSampleUri:
      typeof value.narrationVoiceSampleUri === "string" &&
      value.narrationVoiceSampleUri
        ? value.narrationVoiceSampleUri
        : defaultPreferences.narrationVoiceSampleUri,
    narrationVoiceSampleName:
      typeof value.narrationVoiceSampleName === "string" &&
      value.narrationVoiceSampleName
        ? value.narrationVoiceSampleName
        : defaultPreferences.narrationVoiceSampleName,
    conversationVoiceId:
      typeof value.conversationVoiceId === "string"
        ? value.conversationVoiceId
        : defaultPreferences.conversationVoiceId,
    ttsServerUrl:
      typeof value.ttsServerUrl === "string"
        ? value.ttsServerUrl
        : defaultPreferences.ttsServerUrl,
    deepgramApiKey:
      typeof value.deepgramApiKey === "string"
        ? value.deepgramApiKey
        : defaultPreferences.deepgramApiKey,
    explainServerUrl:
      typeof value.explainServerUrl === "string"
        ? value.explainServerUrl
        : defaultPreferences.explainServerUrl,
    explainModel:
      typeof value.explainModel === "string"
        ? value.explainModel
        : defaultPreferences.explainModel,
    explainApiKey:
      typeof value.explainApiKey === "string"
        ? value.explainApiKey
        : defaultPreferences.explainApiKey,
    resumeWhereLeftOff:
      typeof value.resumeWhereLeftOff === "boolean"
        ? value.resumeWhereLeftOff
        : defaultPreferences.resumeWhereLeftOff,
    hasSeenIntro:
      typeof value.hasSeenIntro === "boolean"
        ? value.hasSeenIntro
        : defaultPreferences.hasSeenIntro,
    hasCompletedSetup:
      typeof value.hasCompletedSetup === "boolean"
        ? value.hasCompletedSetup
        : defaultPreferences.hasCompletedSetup,
  };
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const storedValue = await AsyncStorage.getItem(STORAGE_KEY);
        const parsedValue = storedValue ? JSON.parse(storedValue) : null;

        if (active) {
          setPreferences(normalizePreferences(parsedValue));
        }
      } catch {
        if (active) {
          setPreferences(defaultPreferences);
        }
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    }

    void loadPreferences();

    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = normalizePreferences({ ...current, ...patch });
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(
        () => undefined,
      );
      return next;
    });
  }, []);

  const contextValue = useMemo(
    () => ({ preferences, updatePreferences }),
    [preferences, updatePreferences],
  );

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <PreferencesContext.Provider value={contextValue}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used inside PreferencesProvider.");
  }

  return context;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

