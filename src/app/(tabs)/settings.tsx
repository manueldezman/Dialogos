import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { usePreferences } from "@/context/PreferencesContext";
import { normalizeTtsServerUrl } from "@/preparation/ttsClient";
import { colors, radii, spacing } from "@/theme";

const speedOptions = [0.75, 1, 1.25, 1.5, 1.75, 2];

function formatSpeed(speed: number) {
  return `${speed}×`;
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
    <Screen
      title="Settings"
      subtitle="These preferences apply to every document and stay on this phone."
    >
      <Card>
        <Text style={styles.label}>Narration speed</Text>
        <Text style={styles.helper}>
          The default is 1×. You can choose a speed from 0.75× to 2×.
        </Text>
        <View style={styles.speedRow}>
          {speedOptions.map((speed) => {
            const selected = preferences.narrationSpeed === speed;

            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={speed}
                onPress={() => updatePreferences({ narrationSpeed: speed })}
                style={[styles.speedChip, selected && styles.speedChipSelected]}
              >
                <Text
                  style={[
                    styles.speedChipText,
                    selected && styles.speedChipTextSelected,
                  ]}
                >
                  {formatSpeed(speed)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.label}>Narration voice</Text>
        <Text style={styles.helper}>
          Use default to speak with the voice that the laptop server loads. You
          can also enter a built-in Pocket TTS voice name or a voice URL.
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) =>
            updatePreferences({ narrationVoiceId: value })
          }
          placeholder="default"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={styles.input}
          value={preferences.narrationVoiceId}
        />
      </Card>

      <Card>
        <Text style={styles.label}>Conversation voice</Text>
        <Text style={styles.helper}>
          Enter a Deepgram voice model name, such as aura-2-thalia-en or
          flux-kit-en. The voice speaks the answers in voice conversations.
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) =>
            updatePreferences({ conversationVoiceId: value })
          }
          placeholder="Default Deepgram voice"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={styles.input}
          value={preferences.conversationVoiceId}
        />
      </Card>

      <Card>
        <Text style={styles.label}>Deepgram API key</Text>
        <Text style={styles.helper}>
          Deepgram uses this key for word timestamps and voice conversations.
          The key stays on this phone.
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => updatePreferences({ deepgramApiKey: value })}
          placeholder="Paste your Deepgram API key"
          placeholderTextColor={colors.muted}
          secureTextEntry
          selectionColor={colors.accent}
          style={styles.input}
          value={preferences.deepgramApiKey}
        />
      </Card>

      <Card>
        <Text style={styles.label}>Laptop TTS server</Text>
        <Text style={styles.helper}>
          Dialogos needs this address only while it prepares a document. It is
          not needed for narration after preparation.
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={(value) => updatePreferences({ ttsServerUrl: value })}
          placeholder="http://192.168.1.10:8000"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={styles.input}
          value={preferences.ttsServerUrl}
        />
        <View style={styles.testRow}>
          <ActionButton
            label={testingServer ? "Checking..." : "Test connection"}
            disabled={testingServer}
            onPress={() => void testServerConnection()}
          />
        </View>
        {serverResult ? (
          <Text style={styles.testResult}>{serverResult}</Text>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.label}>Privacy</Text>
        <Text style={styles.helper}>
          Dialogos keeps documents on this phone and has no account or cloud
          document storage. Paragraph text goes to your laptop TTS server for
          audio. Paragraph audio goes to Deepgram for word timestamps. Voice
          conversations send your speech and relevant document passages to
          Deepgram. Delete a document to remove all of its local data.
        </Text>
      </Card>

      <Text style={styles.savedNote}>
        Changes save automatically on this phone.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  helper: {
    marginTop: spacing.xs,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  input: {
    marginTop: spacing.md,
    borderRadius: radii.sm,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  speedRow: {
    marginTop: spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  speedChip: {
    borderRadius: radii.pill,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  speedChipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  speedChipText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.muted,
  },
  speedChipTextSelected: {
    color: colors.accent,
  },
  testRow: {
    marginTop: spacing.md,
    flexDirection: "row",
  },
  testResult: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  savedNote: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
});
