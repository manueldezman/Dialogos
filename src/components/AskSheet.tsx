import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Waveform } from "@/components/Waveform";
import {
  ChevronDownIcon,
  WaveformIcon,
} from "@/components/icons";
import type { VoiceConversation } from "@/conversation/useVoiceConversation";
import { useNow } from "@/hooks/useNow";
import { colors, fonts, radii, spacing } from "@/theme";

type AskSheetProps = {
  quote: string | null;
  pageLabel?: string | null;
  conversation: VoiceConversation;
  onMinimize: () => void;
  onEnd: () => void;
};

function formatTimer(milliseconds: number) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function AskSheet({
  quote,
  pageLabel,
  conversation,
  onMinimize,
  onEnd,
}: AskSheetProps) {
  const [typeOpen, setTypeOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const now = useNow(Boolean(conversation.startedAt));
  const elapsed = conversation.startedAt
    ? Math.max(0, now - conversation.startedAt)
    : 0;

  function sendTyped() {
    const text = draft.trim();

    if (!text) {
      return;
    }

    conversation.sendText(text);
    setDraft("");
    setTypeOpen(false);
  }

  return (
    <View style={styles.sheet}>
      <LinearGradient
        colors={["rgba(255, 154, 98, 0.06)", "rgba(255, 154, 98, 0)"]}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        start={{ x: 0.5, y: 0 }}
        style={styles.wash}
      />
      <View style={styles.header}>
        <View style={styles.tile}>
          <WaveformIcon color={colors.accent} size={18} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>Ask · voice</Text>
          <Text style={styles.title}>Talking it through</Text>
        </View>
        <View style={styles.timer}>
          <View style={styles.timerDot} />
          <Text style={styles.timerText}>{formatTimer(elapsed)}</Text>
        </View>
        <Pressable
          accessibilityLabel="Minimize voice conversation"
          accessibilityRole="button"
          hitSlop={8}
          onPress={onMinimize}
          style={styles.minimize}
        >
          <ChevronDownIcon color={colors.muted} size={15} />
        </Pressable>
      </View>

      {quote ? (
        <View style={styles.quoteStrip}>
          <Text numberOfLines={1} style={styles.quoteText}>
            “{quote}”
          </Text>
          {pageLabel ? (
            <Text style={styles.quotePage}>{pageLabel}</Text>
          ) : null}
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.messages}
        showsVerticalScrollIndicator={false}
        style={styles.messageScroll}
      >
        {conversation.messages.length === 0 ? (
          <Text style={styles.emptyText}>
            Start speaking. Your question and the reply appear here.
          </Text>
        ) : (
          conversation.messages.map((message, index) =>
            message.role === "user" ? (
              <View key={index} style={styles.userBubble}>
                <Text style={styles.userText}>{message.text}</Text>
              </View>
            ) : (
              <View key={index} style={styles.agentMessage}>
                <View style={styles.agentLabel}>
                  <View style={styles.miniWave}>
                    {[10, 16, 12, 6].map((height, bar) => (
                      <View
                        key={bar}
                        style={[
                          styles.miniBar,
                          { height, opacity: 0.6 + bar * 0.1 },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={styles.agentName}>Dialogos</Text>
                </View>
                <Text style={styles.agentText}>{message.text}</Text>
              </View>
            ),
          )
        )}
      </ScrollView>

      {conversation.status === "listening" ? (
        <View style={styles.live}>
          <View style={styles.liveWave}>
            <Waveform percent={100} />
          </View>
          <Text style={styles.liveText}>
            {conversation.phase === "speaking"
              ? "Dialogos is speaking"
              : conversation.phase === "thinking"
                ? "Dialogos is thinking"
                : "Listening for your question"}
          </Text>
        </View>
      ) : conversation.status === "connecting" ? (
        <Text style={styles.liveText}>Connecting to the voice agent</Text>
      ) : conversation.status === "error" && conversation.error ? (
        <Text style={styles.errorText}>{conversation.error}</Text>
      ) : null}

      {typeOpen ? (
        <View style={styles.typeRow}>
          <TextInput
            autoFocus
            onChangeText={setDraft}
            onSubmitEditing={sendTyped}
            placeholder="Type your question"
            placeholderTextColor={colors.faint}
            returnKeyType="send"
            selectionColor={colors.accent}
            style={styles.typeInput}
            value={draft}
          />
          <Pressable
            accessibilityRole="button"
            onPress={sendTyped}
            style={styles.sendButton}
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.controls}>
        <View style={styles.control}>
          <Pressable
            accessibilityLabel={
              conversation.muted ? "Unmute microphone" : "Mute microphone"
            }
            accessibilityRole="button"
            onPress={conversation.toggleMute}
            style={[
              styles.roundControl,
              conversation.muted ? styles.roundControlOn : null,
            ]}
          >
            <WaveformIcon
              color={conversation.muted ? colors.accentInk : colors.ink}
              size={18}
            />
          </Pressable>
          <Text style={styles.controlLabel}>
            {conversation.muted ? "Unmute" : "Mute"}
          </Text>
        </View>

        <View style={styles.control}>
          <Pressable
            accessibilityLabel="End voice conversation"
            accessibilityRole="button"
            onPress={onEnd}
            style={styles.endControl}
          >
            <View style={styles.stopSquare} />
          </Pressable>
          <Text style={styles.controlLabel}>End</Text>
        </View>

        <View style={styles.control}>
          <Pressable
            accessibilityLabel="Type instead"
            accessibilityRole="button"
            onPress={() => setTypeOpen((open) => !open)}
            style={styles.roundControl}
          >
            <Text style={styles.typeGlyph}>Aa</Text>
          </Pressable>
          <Text style={styles.controlLabel}>Type</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "82%",
    gap: spacing.sm2,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderColor: colors.line,
    borderWidth: 1,
    borderBottomWidth: 0,
    backgroundColor: colors.surface,
    paddingTop: spacing.md2,
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.lg,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -10 },
    elevation: 16,
  },
  wash: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 150,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 27,
    color: colors.ink,
  },
  timer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.raised,
  },
  timerDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  timerText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.accent,
  },
  minimize: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.raised,
  },
  quoteStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderLeftColor: colors.accent,
    borderLeftWidth: 2,
    borderRadius: 8,
    backgroundColor: colors.raised,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  quoteText: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 12.5,
    fontStyle: "italic",
    color: colors.muted,
  },
  quotePage: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.faint,
  },
  messageScroll: {
    maxHeight: 210,
  },
  messages: {
    gap: 10,
    paddingVertical: 2,
  },
  emptyText: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },
  userBubble: {
    alignSelf: "flex-end",
    maxWidth: "85%",
    borderRadius: 16,
    borderBottomRightRadius: 5,
    backgroundColor: colors.raised,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  userText: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  agentMessage: {
    alignSelf: "flex-start",
    maxWidth: "92%",
    gap: 4,
  },
  agentLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  miniWave: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 18,
  },
  miniBar: {
    width: 2,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  agentName: {
    fontFamily: fonts.monoMedium,
    fontSize: 8.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.accent,
  },
  agentText: {
    fontFamily: fonts.display,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.ink,
  },
  live: {
    gap: 5,
  },
  liveWave: {
    height: 40,
  },
  liveText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.muted,
  },
  errorText: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.danger,
  },
  typeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  typeInput: {
    flex: 1,
    height: 42,
    borderRadius: radii.sm,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.ink,
  },
  sendButton: {
    height: 42,
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: colors.accent,
    paddingHorizontal: 16,
  },
  sendText: {
    fontFamily: fonts.uiMedium,
    fontSize: 13,
    color: colors.accentInk,
  },
  controls: {
    marginTop: spacing.xs,
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
  },
  control: {
    alignItems: "center",
    gap: 6,
  },
  roundControl: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderWidth: 1,
  },
  roundControlOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  endControl: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  stopSquare: {
    width: 14,
    height: 14,
    borderRadius: 3,
    backgroundColor: colors.accentInk,
  },
  typeGlyph: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.ink,
  },
  controlLabel: {
    fontFamily: fonts.monoMedium,
    fontSize: 8.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.muted,
  },
});
