import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppMenu } from "@/components/AppMenu";
import { BottomSheet } from "@/components/BottomSheet";
import { ChevronLeftIcon, CloseIcon } from "@/components/icons";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { SettingRow } from "@/components/SettingRow";
import { Toggle } from "@/components/Toggle";
import { usePreferences } from "@/context/PreferencesContext";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";
import {
  DEFAULT_MODEL_BYTES,
  downloadModel,
  formatModelBytes,
  readModelState,
  removeModel,
  type ModelState,
} from "@/preparation/modelManager";
import {
  fonts,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";

const speedOptions = [0.75, 1, 1.25, 1.5, 1.75, 2];

type EditableKey = "speed" | "conversationVoice" | "deepgramKey";

const EDITOR_TITLES: Record<EditableKey, string> = {
  speed: "Narration speed",
  conversationVoice: "Conversation voice",
  deepgramKey: "Deepgram API key",
};

function maskKey(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Not set";
  }
  return `Set · ••••${trimmed.slice(-4)}`;
}

function TrailValue({
  value,
  accent = false,
}: {
  value: string;
  accent?: boolean;
}) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  return (
    <Text style={[styles.trailValue, accent ? styles.trailAccent : null]}>
      {value}
    </Text>
  );
}

function modelStatusLabel(state: ModelState) {
  switch (state.kind) {
    case "downloading":
      return "Downloading";
    case "ready":
      return "Ready";
    case "failed":
      return "Not downloaded";
    default:
      return "Not downloaded";
  }
}

export default function SettingsScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const { preference: themePreference, setPreference } = useTheme();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [editing, setEditing] = useState<EditableKey | null>(null);
  const [draft, setDraft] = useState("");
  const [modelSheetOpen, setModelSheetOpen] = useState(false);
  const [modelState, setModelState] = useState<ModelState>({
    kind: "not_downloaded",
  });


  useEffect(() => {
    void readModelState().then(setModelState);
  }, []);

  function openEditor(key: EditableKey) {
    const value =
      key === "speed"
        ? String(preferences.narrationSpeed)
        : key === "conversationVoice"
          ? preferences.conversationVoiceId
          : preferences.deepgramApiKey;
    setDraft(value);
    setEditing(key);
  }

  function closeEditor() {
    setEditing(null);
  }

  function saveEditor() {
    if (!editing) return;
    if (editing === "speed") {
      updatePreferences({ narrationSpeed: Number(draft) });
    } else if (editing === "conversationVoice") {
      updatePreferences({ conversationVoiceId: draft.trim() });
    } else {
      updatePreferences({ deepgramApiKey: draft.trim() });
    }
    closeEditor();
  }

  async function startDownload() {
    const controller = new AbortController();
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
    }, controller.signal);
    setModelState(next);
  }

  function closeModelSheet() {
    setModelSheetOpen(false);
  }

  function handleRemoveModel() {
    removeModel();
    setModelState({ kind: "not_downloaded" });
  }

  const modelStatus = modelStatusLabel(modelState);

  return (
    <Screen title="Settings" hideHeader>
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel="Back"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => router.back()}
          style={styles.topBarSide}
        >
          <ChevronLeftIcon color={colors.ink} size={18} />
        </Pressable>
        <Text style={styles.topBarTitle}>Settings</Text>
        <Text style={styles.topBarMeta}>On this phone</Text>
      </View>

      <Text style={styles.title}>Settings</Text>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Narration</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => setSpeedOpen(true)}
          sub="How fast the cloned voice reads"
          title="Narration speed"
          trail={<TrailValue accent value={`${preferences.narrationSpeed.toFixed(1)}×`} />}
        />
        <SettingRow
          onPress={() => router.push("/voice-sample")}
          sub="Record or import a voice for narration"
          title="Voice sample"
          trail={<TrailValue value={preferences.narrationVoiceSampleName || "Default voice"} />}
        />
        <SettingRow
          onPress={() => setModelSheetOpen(true)}
          sub="Narration runs on this phone"
          title="Model"
          trail={<TrailValue value={modelStatus} />}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Voice conversations</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => openEditor("conversationVoice")}
          sub="Used when you ask the book by voice"
          title="Conversation voice"
          trail={<TrailValue value={preferences.conversationVoiceId || "Default"} />}
        />
        <SettingRow
          onPress={() => openEditor("deepgramKey")}
          sub="Timestamps and spoken answers"
          title="Deepgram API key"
          trail={<TrailValue value={maskKey(preferences.deepgramApiKey)} />}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Playback</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          sub="Continue at the exact word after a break"
          title="Resume where you left off"
          trail={
            <Toggle
              label="Resume where you left off"
              on={preferences.resumeWhereLeftOff}
              onPress={() =>
                updatePreferences({
                  resumeWhereLeftOff: !preferences.resumeWhereLeftOff,
                })
              }
            />
          }
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Appearance</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => setAppearanceOpen(true)}
          sub="Light, dark, or follow the phone"
          title="Theme"
          trail={
            <TrailValue
              value={
                themePreference === "system"
                  ? "System"
                  : themePreference === "light"
                    ? "Light"
                    : "Dark"
              }
            />
          }
        />
      </View>

      <AppMenu
        items={speedOptions.map((speed) => ({
          label: `${speed.toFixed(2)}×`,
          onPress: () => updatePreferences({ narrationSpeed: speed }),
        }))}
        onClose={() => setSpeedOpen(false)}
        title="Narration speed"
        visible={speedOpen}
      />

      <AppMenu
        items={[
          { label: "System", onPress: () => setPreference("system") },
          { label: "Light", onPress: () => setPreference("light") },
          { label: "Dark", onPress: () => setPreference("dark") },
        ]}
        onClose={() => setAppearanceOpen(false)}
        title="Theme"
        visible={appearanceOpen}
      />

      {editing ? (
        <BottomSheet visible onClose={closeEditor}>
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetKicker}>Settings</Text>
              <Text style={styles.sheetTitle}>{EDITOR_TITLES[editing]}</Text>
            </View>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={closeEditor} style={styles.closeButton}>
              <CloseIcon color={colors.muted} size={15} />
            </Pressable>
          </View>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onChangeText={setDraft}
            onSubmitEditing={saveEditor}
            placeholder={editing === "deepgramKey" ? "Deepgram API key" : "Voice name"}
            placeholderTextColor={colors.faint}
            returnKeyType="done"
            secureTextEntry={editing === "deepgramKey"}
            style={styles.input}
            value={draft}
          />
          <Pressable accessibilityRole="button" onPress={saveEditor} style={({ pressed }) => [styles.editorSaveButton, pressed && styles.pressed]}>
            <Text style={styles.mainButtonLabel}>Save</Text>
          </Pressable>
        </BottomSheet>
      ) : null}

      {modelSheetOpen ? (
        <BottomSheet visible onClose={closeModelSheet}>
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetKicker}>Model</Text>
              <Text style={styles.sheetTitle}>
                {modelState.kind === "downloading"
                  ? "Downloading the model"
                  : modelState.kind === "ready"
                    ? "Model ready"
                    : modelState.kind === "failed"
                      ? "Download failed"
                      : "Download the model"}
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              onPress={closeModelSheet}
              style={styles.closeButton}
            >
              <CloseIcon color={colors.muted} size={15} />
            </Pressable>
          </View>

          {modelState.kind === "downloading" ? (
            <View style={styles.sheetBody}>
              <View style={styles.downloadNumbers}>
                <Text style={styles.downloadPercent}>{modelState.progress}%</Text>
                <Text style={styles.sheetMeta}>
                  {formatModelBytes(modelState.downloadedBytes)} of {formatModelBytes(modelState.totalBytes || DEFAULT_MODEL_BYTES)}
                </Text>
              </View>
              <ProgressBar percent={modelState.progress} />
            </View>
          ) : null}

          {modelState.kind === "ready" ? (
            <View style={styles.sheetBody}>
              <View style={styles.modelRow}>
                <View style={styles.modelRowText}>
                  <Text style={styles.modelRowTitle}>Narration model</Text>
                  <Text style={styles.modelRowSub}>On this phone</Text>
                </View>
                <Text style={styles.modelRowValue}>{formatModelBytes(modelState.bytes)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={handleRemoveModel}
                style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}
              >
                <Text style={styles.dangerButtonLabel}>Remove</Text>
              </Pressable>
            </View>
          ) : null}

          {modelState.kind === "failed" ? (
            <View style={styles.sheetBody}>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{modelState.message}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void startDownload()}
                style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}
              >
                <Text style={styles.mainButtonLabel}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {modelState.kind === "not_downloaded" ? (
            <View style={styles.sheetBody}>
              <Text style={styles.sheetSentence}>
                The narration model downloads once to this phone.
              </Text>
              <Text style={styles.sheetMeta}>
                Not downloaded · {formatModelBytes(DEFAULT_MODEL_BYTES)}
              </Text>
              <View style={styles.sheetActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void startDownload()}
                  style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}
                >
                  <Text style={styles.mainButtonLabel}>Download</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={closeModelSheet}
                  style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryButtonLabel}>Not now</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </BottomSheet>
      ) : null}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 56,
      paddingTop: 8,
    },
    topBarSide: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: -8,
    },
    topBarTitle: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    topBarMeta: {
      minWidth: 72,
      textAlign: "right",
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    title: {
      marginTop: 2,
      fontFamily: fonts.uiSemibold,
      fontSize: 27,
      lineHeight: 30,
      letterSpacing: -0.8,
      color: colors.ink,
    },
    section: {
      marginTop: 18,
    },
    sectionLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
      marginBottom: 8,
    },
    sectionLine: {
      height: 1,
      backgroundColor: colors.line,
    },
    trailValue: {
      fontFamily: fonts.uiSemibold,
      fontSize: 9,
      color: colors.muted,
    },
    trailAccent: {
      color: colors.ink,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 10,
      marginBottom: 10,
    },
    sheetKicker: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8,
      letterSpacing: 1.3,
      textTransform: "uppercase",
      color: colors.muted,
    },
    sheetTitle: {
      marginTop: 4,
      fontFamily: fonts.displayMedium,
      fontSize: 21,
      lineHeight: 25,
      letterSpacing: -0.2,
      color: colors.ink,
    },
    closeButton: {
      width: 30,
      height: 30,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetBody: {
      gap: 10,
    },
    sheetSentence: {
      fontFamily: fonts.display,
      fontSize: 14.5,
      lineHeight: 22,
      color: colors.soft,
    },
    sheetMeta: {
      fontFamily: fonts.uiSemibold,
      fontSize: 8.6,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    sheetActions: {
      marginTop: 6,
      flexDirection: "row",
      gap: 10,
    },
    mainButton: {
      flex: 1,
      height: 46,
      borderRadius: 6,
      backgroundColor: colors.ink,
      alignItems: "center",
      justifyContent: "center",
    },
    editorSaveButton: {
      marginTop: 12,
      height: 46,
      borderRadius: 6,
      backgroundColor: colors.ink,
      alignItems: "center",
      justifyContent: "center",
    },
    mainButtonLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 0.2,
      color: colors.ground,
    },
    secondaryButton: {
      flex: 1,
      height: 46,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryButtonLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 0.2,
      color: colors.ink,
    },
    downloadNumbers: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
    },
    downloadPercent: {
      fontFamily: fonts.uiSemibold,
      fontSize: 23,
      lineHeight: 23,
      letterSpacing: -0.7,
      color: colors.ink,
    },
    modelRow: {
      minHeight: 56,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.line,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    modelRowText: {
      flex: 1,
    },
    modelRowTitle: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      color: colors.ink,
    },
    modelRowSub: {
      marginTop: 2,
      fontFamily: fonts.ui,
      fontSize: 10,
      color: colors.muted,
    },
    modelRowValue: {
      fontFamily: fonts.uiSemibold,
      fontSize: 9,
      color: colors.ink,
    },
    dangerButton: {
      height: 46,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    dangerButtonLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 0.2,
      color: colors.danger,
    },
    errorBox: {
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
      borderRadius: 6,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    errorText: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      lineHeight: 20,
      color: colors.danger,
    },
    pressed: {
      opacity: 0.82,
    },
    input: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      borderRadius: 6,
      paddingHorizontal: 14,
      fontFamily: fonts.ui,
      fontSize: 14,
      color: colors.ink,
      backgroundColor: colors.surface,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
