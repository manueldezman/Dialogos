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
import { ChevronRightIcon, KeyIcon } from "@/components/icons";
import { SectionLabel } from "@/components/SectionLabel";
import { SettingRow } from "@/components/SettingRow";
import { Screen } from "@/components/Screen";
import { Toggle } from "@/components/Toggle";
import { usePreferences } from "@/context/PreferencesContext";
import { useTheme } from "@/context/ThemeContext";
import { normalizeTtsServerUrl } from "@/preparation/ttsClient";
import { colors, fonts, radii, spacing } from "@/theme";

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
  return (
    <Text style={[styles.trailValue, accent ? styles.trailAccent : null]}>
      {value}
    </Text>
  );
}

export default function SettingsScreen() {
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
    <Screen title="Settings" hideHeader onBack={() => router.back()}>
      <Text style={styles.eyebrow}>Local preferences</Text>
      <Text style={styles.title}>Settings</Text>

      <View style={styles.section}>
        <SectionLabel label="Appearance" />
        <View style={styles.rows}>
          <SettingRow
            onPress={() => setAppearanceOpen(true)}
            sub="Light, dark, or follow the phone"
            title="Theme"
            trail={
              <>
                <TrailValue
                  value={
                    themePreference === "system"
                      ? "System"
                      : themePreference === "light"
                        ? "Light"
                        : "Dark"
                  }
                />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Narration" />
        <View style={styles.rows}>
          <SettingRow
            onPress={() => openEditor("speed")}
            sub="How fast the cloned voice reads"
            title="Narration speed"
            trail={
              <>
                <TrailValue
                  accent
                  value={`${preferences.narrationSpeed.toFixed(1)}×`}
                />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
          <SettingRow
            onPress={() => openEditor("narrationVoice")}
            sub="Cloned from you by Pocket TTS"
            title="Narration voice"
            trail={
              <>
                <TrailValue value={preferences.narrationVoiceId || "default"} />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Voice conversations" />
        <View style={styles.rows}>
          <SettingRow
            onPress={() => openEditor("conversationVoice")}
            sub="Used when you ask the book by voice"
            title="Conversation voice"
            trail={
              <>
                <TrailValue
                  value={preferences.conversationVoiceId || "Default"}
                />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
          <SettingRow
            onPress={() => openEditor("deepgramKey")}
            sub="Timestamps and spoken answers"
            title="Deepgram API key"
            trail={
              <>
                <View style={styles.keyMask}>
                  <KeyIcon color={colors.faint} />
                  <Text style={styles.keyMaskText}>
                    {maskKey(preferences.deepgramApiKey)}
                  </Text>
                </View>
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Explain" />
        <View style={styles.rows}>
          <SettingRow
            onPress={() => openEditor("explainServer")}
            sub="OpenAI-compatible endpoint"
            title="Explain server"
            trail={
              <>
                <TrailValue
                  value={
                    preferences.explainServerUrl.replace(/^https?:\/\//, "") ||
                    "Not set"
                  }
                />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
          <SettingRow
            onPress={() => openEditor("explainModel")}
            sub="A free model from openrouter.ai"
            title="Explain model"
            trail={
              <>
                <TrailValue value={preferences.explainModel || "Not set"} />
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
          <SettingRow
            onPress={() => openEditor("explainKey")}
            sub="Used only when you tap Explain"
            title="Explain API key"
            trail={
              <>
                <View style={styles.keyMask}>
                  <KeyIcon color={colors.faint} />
                  <Text style={styles.keyMaskText}>
                    {maskKey(preferences.explainApiKey)}
                  </Text>
                </View>
                <ChevronRightIcon color={colors.faint} />
              </>
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Laptop TTS server" />
        <View style={styles.rows}>
          <SettingRow
            onPress={() => openEditor("ttsServer")}
            sub={preferences.ttsServerUrl || "Not set"}
            title="Pocket TTS server"
            trail={
              <View
                style={[
                  styles.serverBadge,
                  serverState === "connected"
                    ? styles.serverBadgeOn
                    : serverState === "offline"
                      ? styles.serverBadgeOff
                      : null,
                ]}
              >
                <View
                  style={[
                    styles.serverDot,
                    serverState === "connected"
                      ? styles.serverDotOn
                      : serverState === "offline"
                        ? styles.serverDotOff
                        : null,
                  ]}
                />
                <Text
                  style={[
                    styles.serverBadgeText,
                    serverState === "connected"
                      ? styles.serverBadgeTextOn
                      : serverState === "offline"
                        ? styles.serverBadgeTextOff
                        : null,
                  ]}
                >
                  {serverState === "connected"
                    ? "Connected"
                    : serverState === "offline"
                      ? "Offline"
                      : "Not checked"}
                </Text>
              </View>
            }
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Playback" />
        <View style={styles.rows}>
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
      </View>

      <View style={styles.note}>
        <KeyIcon color={colors.accent} size={15} />
        <Text style={styles.noteText}>
          <Text style={styles.noteStrong}>Stored on this phone only.</Text> No
          account, no sync. Keys are used only when you start a narration or a
          conversation.
        </Text>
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

const styles = StyleSheet.create({
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  title: {
    marginTop: 6,
    fontFamily: fonts.displayLight,
    fontSize: 38,
    lineHeight: 38,
    letterSpacing: -1.14,
    color: colors.ink,
  },
  section: {
    marginTop: spacing.md,
    gap: 3,
  },
  rows: {
    marginTop: 3,
  },
  trailValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 11,
    letterSpacing: 0.66,
    textTransform: "uppercase",
    color: colors.ink,
  },
  trailAccent: {
    color: colors.accent,
  },
  keyMask: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  keyMaskText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.4,
    color: colors.muted,
  },
  serverBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.raised,
  },
  serverBadgeOn: {
    backgroundColor: colors.accentSoft,
  },
  serverBadgeOff: {
    backgroundColor: colors.dangerSoft,
  },
  serverDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.muted,
  },
  serverDotOn: {
    backgroundColor: colors.accent,
  },
  serverDotOff: {
    backgroundColor: colors.danger,
  },
  serverBadgeText: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.muted,
  },
  serverBadgeTextOn: {
    color: colors.accent,
  },
  serverBadgeTextOff: {
    color: colors.danger,
  },
  note: {
    marginTop: spacing.lg,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: "rgba(22, 22, 19, 0.6)",
  },
  noteText: {
    flex: 1,
    fontFamily: fonts.ui,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
  },
  noteStrong: {
    fontFamily: fonts.uiMedium,
    color: colors.ink,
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
    fontFamily: fonts.monoMedium,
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
    fontFamily: fonts.mono,
    fontSize: 12,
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
    fontFamily: fonts.mono,
    fontSize: 11,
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
});
