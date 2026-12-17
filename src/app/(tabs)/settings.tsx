import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { SectionLabel } from "@/components/SectionLabel";
import { Screen } from "@/components/Screen";
import { usePreferences } from "@/context/PreferencesContext";
import { normalizeTtsServerUrl } from "@/preparation/ttsClient";
import { colors, fonts, radii, spacing } from "@/theme";

const speedOptions = [0.75, 1, 1.25, 1.5, 1.75, 2];

function formatSpeed(speed: number) {
  return `${speed}×`;
}

type FieldProps = {
  label: string;
  helper?: string;
  value: string;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: "default" | "url";
  onChangeText: (value: string) => void;
};

function Field({
  label,
  helper,
  value,
  placeholder,
  secure = false,
  keyboardType = "default",
  onChangeText,
}: FieldProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>{label}</Text>
      {helper ? <Text style={styles.rowSub}>{helper}</Text> : null}
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        secureTextEntry={secure}
        selectionColor={colors.accent}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const { preferences, updatePreferences } = usePreferences();
  const [testingServer, setTestingServer] = useState(false);
  const [serverResult, setServerResult] = useState<string | null>(null);

  async function testServerConnection() {
    const baseUrl = normalizeTtsServerUrl(preferences.ttsServerUrl);

    if (!baseUrl) {
      setServerResult("Enter the server address first.");
      return;
    }

    setTestingServer(true);
    setServerResult(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(`${baseUrl}/health`, {
        signal: controller.signal,
      });
      setServerResult(
        response.ok
          ? "Server reachable."
          : `Server answered with status ${response.status}.`,
      );
    } catch {
      setServerResult(
        "Cannot reach the server. Check the address and that the server is running.",
      );
    } finally {
      clearTimeout(timeout);
      setTestingServer(false);
    }
  }

  return (
    <Screen title="Settings" hideHeader>
      <Text style={styles.eyebrow}>Local preferences</Text>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.lead}>
        These preferences apply to every document and stay on this phone.
      </Text>

      <View style={styles.section}>
        <SectionLabel label="Narration" />
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowTitle}>Narration speed</Text>
            <Text style={styles.rowSub}>
              How fast the cloned voice reads. The default is 1×.
            </Text>
            <View style={styles.chipRow}>
              {speedOptions.map((speed) => {
                const selected = preferences.narrationSpeed === speed;

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={speed}
                    onPress={() => updatePreferences({ narrationSpeed: speed })}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {formatSpeed(speed)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Field
            helper="Use default for the voice that the laptop server loads. A built-in Pocket TTS name or voice URL also works."
            label="Narration voice"
            onChangeText={(value) =>
              updatePreferences({ narrationVoiceId: value })
            }
            placeholder="default"
            value={preferences.narrationVoiceId}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Voice conversations" />
        <View style={styles.card}>
          <Field
            helper="A Deepgram voice model, such as aura-2-thalia-en or flux-kit-en."
            label="Conversation voice"
            onChangeText={(value) =>
              updatePreferences({ conversationVoiceId: value })
            }
            placeholder="aura-2-thalia-en"
            value={preferences.conversationVoiceId}
          />
          <Field
            helper="Used for word timestamps and spoken answers."
            label="Deepgram API key"
            onChangeText={(value) =>
              updatePreferences({ deepgramApiKey: value })
            }
            placeholder="Paste your Deepgram API key"
            secure
            value={preferences.deepgramApiKey}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Explain" />
        <View style={styles.card}>
          <Field
            helper="An OpenAI-compatible endpoint. OpenRouter uses https://openrouter.ai/api/v1."
            keyboardType="url"
            label="Explain server"
            onChangeText={(value) =>
              updatePreferences({ explainServerUrl: value })
            }
            placeholder="https://openrouter.ai/api/v1"
            value={preferences.explainServerUrl}
          />
          <Field
            helper="A free model ID from openrouter.ai/models, for example deepseek/deepseek-chat:free."
            label="Explain model"
            onChangeText={(value) => updatePreferences({ explainModel: value })}
            placeholder="deepseek/deepseek-chat:free"
            value={preferences.explainModel}
          />
          <Field
            helper="Used only when you tap Explain."
            label="Explain API key"
            onChangeText={(value) =>
              updatePreferences({ explainApiKey: value })
            }
            placeholder="Paste your OpenRouter key"
            secure
            value={preferences.explainApiKey}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionLabel label="Laptop TTS server" />
        <View style={styles.card}>
          <Field
            helper="Needed only while Dialogos prepares audio. Not needed for playback."
            keyboardType="url"
            label="Pocket TTS server"
            onChangeText={(value) => updatePreferences({ ttsServerUrl: value })}
            placeholder="http://192.168.1.10:8000"
            value={preferences.ttsServerUrl}
          />
          <View style={styles.testRow}>
            <ActionButton
              disabled={testingServer}
              label={testingServer ? "Checking..." : "Test connection"}
              onPress={() => void testServerConnection()}
            />
          </View>
          {serverResult ? (
            <Text style={styles.testResult}>{serverResult}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.privacyCard}>
        <Text style={styles.privacyTitle}>Stored on this phone only</Text>
        <Text style={styles.privacyText}>
          No account and no sync. Paragraph text goes to your laptop TTS server
          for audio. Paragraph audio and voice conversations go to Deepgram.
          Explain sends the selected passage to your Explain server. Keys are
          used only when you start one of those actions.
        </Text>
      </View>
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
    marginTop: spacing.sm,
    fontFamily: fonts.displayLight,
    fontSize: 38,
    lineHeight: 41,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  lead: {
    marginTop: spacing.sm,
    fontFamily: fonts.ui,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
  },
  section: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  card: {
    borderRadius: radii.lg,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm2,
    gap: spacing.xs,
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: {
    fontFamily: fonts.uiMedium,
    fontSize: 14,
    color: colors.ink,
  },
  rowSub: {
    fontFamily: fonts.ui,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
  },
  input: {
    marginTop: spacing.xs,
    height: 42,
    borderRadius: radii.sm,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: spacing.sm2,
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.ink,
  },
  chipRow: {
    marginTop: spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    borderRadius: radii.pill,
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
  testRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm2,
    flexDirection: "row",
  },
  testResult: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm2,
    paddingTop: spacing.sm,
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },
  privacyCard: {
    marginTop: spacing.lg,
    borderRadius: radii.md,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    padding: spacing.md,
    gap: spacing.xs,
  },
  privacyTitle: {
    fontFamily: fonts.uiMedium,
    fontSize: 13,
    color: colors.ink,
  },
  privacyText: {
    fontFamily: fonts.ui,
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.muted,
  },
});
