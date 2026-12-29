import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionButton } from "@/components/ActionButton";
import { ProgressBar } from "@/components/ProgressBar";
import { usePreferences } from "@/context/PreferencesContext";
import { useThemedStyles } from "@/context/ThemeContext";
import {
  DEFAULT_MODEL_BYTES,
  downloadModel,
  formatModelBytes,
  readModelState,
  type ModelState,
} from "@/preparation/modelManager";
import { fonts, type ThemeColors, darkColors, lightColors } from "@/theme";

export default function SetupScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const [modelState, setModelState] = useState<ModelState>({
    kind: "not_downloaded",
  });

  useEffect(() => {
    void readModelState().then(setModelState);
  }, []);

  async function startDownload() {
    setModelState({
      kind: "downloading",
      progress: 0,
      downloadedBytes: 0,
      totalBytes: DEFAULT_MODEL_BYTES,
    });
    const next = await downloadModel((value) => {
      setModelState({
        kind: "downloading",
        progress: Math.round(value.progress * 100),
        downloadedBytes: value.downloadedBytes,
        totalBytes: value.totalBytes,
      });
    });
    setModelState(next);
  }

  function finish() {
    updatePreferences({ hasCompletedSetup: true, hasSeenIntro: true });
    router.replace("/(tabs)");
  }

  const hasCustomVoice = Boolean(preferences.narrationVoiceSampleUri);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>Setup</Text>
        <Text style={styles.title}>Get your phone ready for narration</Text>
        <Text style={styles.body}>
          Download the narration model and choose the voice you want to hear.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Narration model</Text>
          <Text style={styles.cardValue}>
            {modelState.kind === "ready"
              ? `Ready · ${formatModelBytes(modelState.bytes)}`
              : modelState.kind === "downloading"
                ? `Downloading · ${modelState.progress}%`
                : modelState.kind === "failed"
                  ? "Download failed"
                  : `Not downloaded · ${formatModelBytes(DEFAULT_MODEL_BYTES)}`}
          </Text>
          {modelState.kind === "downloading" ? (
            <View style={styles.progressWrap}>
              <ProgressBar percent={modelState.progress} />
            </View>
          ) : null}
          {modelState.kind === "failed" ? (
            <Text style={styles.errorText}>{modelState.message}</Text>
          ) : null}
          {modelState.kind !== "ready" && modelState.kind !== "downloading" ? (
            <View style={styles.cardAction}>
              <ActionButton
                label={modelState.kind === "failed" ? "Try again" : "Download model"}
                onPress={() => void startDownload()}
                variant="secondary"
              />
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Voice</Text>
          <Text style={styles.cardValue}>
            {hasCustomVoice ? "Your voice sample" : "Default voice"}
          </Text>
          <Text style={styles.cardBody}>
            You can use the default voice now or record your own voice sample.
          </Text>
          <View style={styles.voiceActions}>
            <ActionButton
              label={hasCustomVoice ? "Change voice sample" : "Record or import voice"}
              onPress={() => router.push("/voice-sample")}
              variant="secondary"
            />
            {hasCustomVoice ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  updatePreferences({
                    narrationVoiceSampleUri: null,
                    narrationVoiceSampleName: "Default voice",
                    narrationVoiceId: "default",
                  })
                }
                style={styles.linkButton}
              >
                <Text style={styles.linkLabel}>Use default voice</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <ActionButton label="Continue" onPress={finish} />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    content: {
      flex: 1,
      paddingHorizontal: 22,
      paddingTop: 24,
    },
    eyebrow: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    title: {
      marginTop: 10,
      fontFamily: fonts.displayMedium,
      fontSize: 34,
      lineHeight: 38,
      letterSpacing: -0.8,
      color: colors.ink,
    },
    body: {
      marginTop: 12,
      fontFamily: fonts.display,
      fontSize: 15,
      lineHeight: 24,
      color: colors.soft,
      maxWidth: 320,
    },
    card: {
      marginTop: 22,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    cardLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    cardValue: {
      marginTop: 8,
      fontFamily: fonts.uiMedium,
      fontSize: 16,
      lineHeight: 22,
      color: colors.ink,
    },
    cardBody: {
      marginTop: 6,
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 20,
      color: colors.muted,
    },
    progressWrap: {
      marginTop: 12,
    },
    cardAction: {
      marginTop: 14,
      alignItems: "flex-start",
    },
    voiceActions: {
      marginTop: 14,
      alignItems: "flex-start",
      gap: 10,
    },
    linkButton: {
      minHeight: 36,
      justifyContent: "center",
    },
    linkLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      color: colors.muted,
      textDecorationLine: "underline",
    },
    errorText: {
      marginTop: 8,
      fontFamily: fonts.ui,
      fontSize: 12,
      lineHeight: 18,
      color: colors.danger,
    },
    footer: {
      paddingHorizontal: 22,
      paddingBottom: 18,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
