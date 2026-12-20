import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { AppMenu } from "@/components/AppMenu";
import { ChevronLeftIcon } from "@/components/icons";
import { SettingRow } from "@/components/SettingRow";
import { Screen } from "@/components/Screen";
import { Toggle } from "@/components/Toggle";
import { usePreferences } from "@/context/PreferencesContext";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";
import { normalizeTtsServerUrl } from "@/preparation/ttsClient";
import { fonts, radii, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";

const speedOptions = [0.75, 1, 1.25, 1.5, 1.75, 2];

type EditableKey =
  | "speed"
  | "narrationVoice"
  | "conversationVoice"
  | "deepgramKey"
  | "ttsServer"
  | "explainServer"
  | "explainModel"
  | "explainKey";

const EDITOR_TITLES: Record<EditableKey, string> = {
  speed: "Narration speed",
  narrationVoice: "Narration voice",
  conversationVoice: "Conversation voice",
  deepgramKey: "Deepgram API key",
  ttsServer: "Pocket TTS server",
  explainServer: "Explain server",
  explainModel: "Explain model",
  explainKey: "Explain API key",
};

const SECRET_KEYS: EditableKey[] = ["deepgramKey", "explainKey"];

function maskKey(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "Not set";
  }

  return `••••${trimmed.slice(-4)}`;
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

export default function SettingsScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const { preference: themePreference, setPreference } = useTheme();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [editing, setEditing] = useState<EditableKey | null>(null);
  const [draft, setDraft] = useState("");
  const [testing, setTesting] = useState(false);
  const [serverResult, setServerResult] = useState<string | null>(null);
  const [serverState, setServerState] = useState<
    "unknown" | "connected" | "offline"
  >("unknown");

  function currentValue(key: EditableKey) {
    switch (key) {
      case "speed":
        return String(preferences.narrationSpeed);
      case "narrationVoice":
        return preferences.narrationVoiceId;
      case "conversationVoice":
        return preferences.conversationVoiceId;
      case "deepgramKey":
        return preferences.deepgramApiKey;
      case "ttsServer":
        return preferences.ttsServerUrl;
      case "explainServer":
        return preferences.explainServerUrl;
      case "explainModel":
        return preferences.explainModel;
      case "explainKey":
        return preferences.explainApiKey;
    }
  }

  function openEditor(key: EditableKey) {
    setDraft(currentValue(key));
    setServerResult(null);
    setEditing(key);
  }

  function closeEditor() {
    setEditing(null);
    setTesting(false);
    setServerResult(null);
  }

  function saveEditor() {
    if (!editing) {
      return;
    }

    switch (editing) {
      case "speed":
        updatePreferences({ narrationSpeed: Number(draft) });
        break;
      case "narrationVoice":
        updatePreferences({ narrationVoiceId: draft });
        break;
      case "conversationVoice":
        updatePreferences({ conversationVoiceId: draft });
        break;
      case "deepgramKey":
        updatePreferences({ deepgramApiKey: draft.trim() });
        break;
      case "ttsServer":
        updatePreferences({ ttsServerUrl: draft.trim() });
        break;
      case "explainServer":
        updatePreferences({ explainServerUrl: draft.trim() });
        break;
      case "explainModel":
        updatePreferences({ explainModel: draft.trim() });
        break;
      case "explainKey":
        updatePreferences({ explainApiKey: draft.trim() });
        break;
    }

    closeEditor();
  }

  async function testServerConnection() {
    const baseUrl = normalizeTtsServerUrl(draft);

    if (!baseUrl) {
      setServerResult("Enter the server address first.");
      setServerState("offline");
      return;
    }

    setTesting(true);
    setServerResult(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`${baseUrl}/health`, {
        signal: controller.signal,
      });
      const ok = response.ok;
      setServerState(ok ? "connected" : "offline");
      setServerResult(
        ok
          ? "Server reachable."
          : `Server answered with status ${response.status}.`,
      );
    } catch {
      setServerState("offline");
      setServerResult(
        "Cannot reach the server. Check the address and that the server is running.",
      );
    } finally {
      clearTimeout(timeout);
      setTesting(false);
    }
  }

  const isSecret = editing ? SECRET_KEYS.includes(editing) : false;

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
          onPress={() => openEditor("speed")}
          sub="How fast the cloned voice reads"
          title="Narration speed"
          trail={
            <TrailValue
              accent
              value={`${preferences.narrationSpeed.toFixed(1)}×`}
            />
          }
        />
        <SettingRow
          onPress={() => openEditor("narrationVoice")}
          sub="Cloned from you by Pocket TTS"
          title="Narration voice"
          trail={
            <TrailValue value={preferences.narrationVoiceId || "Default"} />
          }
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Voice conversations</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => openEditor("conversationVoice")}
          sub="Used when you ask the book by voice"
          title="Conversation voice"
          trail={
            <TrailValue value={preferences.conversationVoiceId || "Default"} />
          }
        />
        <SettingRow
          onPress={() => openEditor("deepgramKey")}
          sub="Timestamps and spoken answers"
          title="Deepgram API key"
          trail={<TrailValue value={maskKey(preferences.deepgramApiKey)} />}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Laptop TTS server</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => openEditor("ttsServer")}
          sub={preferences.ttsServerUrl || "Not set"}
          title="Pocket TTS server"
          trail={
            <TrailValue
              accent={serverState === "connected"}
              value={
                serverState === "connected"
                  ? "Connected"
                  : serverState === "offline"
                    ? "Offline"
                    : "Check"
              }
            />
          }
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

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Explain</Text>
        <View style={styles.sectionLine} />
        <SettingRow
          onPress={() => openEditor("explainServer")}
          sub="OpenAI-compatible endpoint"
          title="Explain server"
          trail={
            <TrailValue
              value={
                preferences.explainServerUrl.replace(/^https?:\/\//, "") ||
                "Not set"
              }
            />
          }
        />
        <SettingRow
          onPress={() => openEditor("explainModel")}
          sub="A free model from openrouter.ai"
          title="Explain model"
          trail={<TrailValue value={preferences.explainModel || "Not set"} />}
        />
        <SettingRow
          onPress={() => openEditor("explainKey")}
          sub="Used only when you tap Explain"
          title="Explain API key"
          trail={<TrailValue value={maskKey(preferences.explainApiKey)} />}
        />
      </View>

      <Modal
        animationType="slide"
        onRequestClose={closeEditor}
        transparent
        visible={editing !== null}
      >
        <Pressable style={styles.backdrop} onPress={closeEditor} />
        <View style={styles.sheet}>
          <Text style={styles.sheetEyebrow}>Edit</Text>
          <Text style={styles.sheetTitle}>
            {editing ? EDITOR_TITLES[editing] : ""}
          </Text>

          {editing === "speed" ? (
            <View style={styles.chipRow}>
              {speedOptions.map((speed) => {
                const selected = Number(draft) === speed;

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={speed}
                    onPress={() => setDraft(String(speed))}
                    style={[styles.chip, selected ? styles.chipSelected : null]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected ? styles.chipTextSelected : null,
                      ]}
                    >
                      {speed}×
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={
                editing === "ttsServer" || editing === "explainServer"
                  ? "url"
                  : "default"
              }
              onChangeText={setDraft}
              placeholder={EDITOR_TITLES[editing ?? "speed"]}
              placeholderTextColor={colors.faint}
              secureTextEntry={isSecret}
              selectionColor={colors.accent}
              style={styles.input}
              value={draft}
            />
          )}

          {editing === "ttsServer" ? (
            <View style={styles.testBlock}>
              <ActionButton
                disabled={testing}
                label={testing ? "Checking..." : "Test connection"}
                onPress={() => void testServerConnection()}
              />
              {serverResult ? (
                <Text style={styles.resultText}>{serverResult}</Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.sheetActions}>
            <ActionButton label="Save" variant="primary" onPress={saveEditor} />
            <ActionButton label="Cancel" onPress={closeEditor} />
          </View>
        </View>
      </Modal>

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
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 48,
    paddingTop: 4,
  },
  topBarSide: {
    width: 60,
  },
  topBarTitle: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  topBarMeta: {
    width: 60,
    textAlign: "right",
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.muted,
  },
  title: {
    marginTop: spacing.md,
    fontFamily: fonts.uiSemibold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.6,
    color: colors.ink,
  },
  section: {
    marginTop: spacing.lg,
  },
  sectionLabel: {
    fontFamily: fonts.uiSemibold,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  sectionLine: {
    marginTop: 8,
    height: 1,
    backgroundColor: colors.line,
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
    padding: 22,
    paddingBottom: 40,
  },
  sheetEyebrow: {
    fontFamily: fonts.uiSemibold,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
  },
  sheetTitle: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 27,
    color: colors.ink,
  },
  input: {
    marginTop: spacing.xs,
    height: 48,
    borderRadius: radii.sm,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 14,
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.ink,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    borderRadius: 999,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    fontFamily: fonts.uiMedium,
    fontSize: 12,
    color: colors.muted,
  },
  chipTextSelected: {
    color: colors.accent,
  },
  testBlock: {
    gap: spacing.sm,
    alignItems: "flex-start",
  },
  resultText: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },
  sheetActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  trailValue: {
    fontFamily: fonts.uiMedium,
    fontSize: 13,
    color: colors.ink,
  },
  trailAccent: {
    color: colors.accent,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

