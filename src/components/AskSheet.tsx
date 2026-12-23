import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CloseIcon, KeyboardIcon } from "@/components/icons";
import type { VoiceConversation } from "@/conversation/useVoiceConversation";
import { useNow } from "@/hooks/useNow";
import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type AskSheetProps = {
  quote: string | null;
  pageLabel?: string | null;
  documentTitle?: string;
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

function DotMatrix({ active }: { active: boolean }) {
  const { colors } = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  const dots = useMemo(() => {
    const list: { x: number; y: number; radius: number; opacity: number }[] =
      [];

    for (let y = -9; y <= 9; y += 1) {
      for (let x = -9; x <= 9; x += 1) {
        const distance = Math.sqrt(x * x + y * y);

        if (distance > 9.4) {
          continue;
        }

        const falloff = 1 - distance / 9.4;
        list.push({
          x,
          y,
          radius: 0.1 + falloff * 0.26,
          opacity: 0.22 + falloff * 0.72,
        });
      }
    }

    return list;
  }, []);

  useEffect(() => {
    if (!active) {
      scale.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.07,
          duration: 720,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.96,
          duration: 720,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => loop.stop();
  }, [active, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Svg width={300} height={300} viewBox="-10 -10 20 20">
        {dots.map((dot, index) => (
          <Circle
            key={index}
            cx={dot.x}
            cy={dot.y}
            r={dot.radius}
            fill={colors.accent}
            opacity={dot.opacity}
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

export function AskSheet({
  quote,
  pageLabel,
  documentTitle,
  conversation,
  onMinimize,
  onEnd,
}: AskSheetProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [typeOpen, setTypeOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const now = useNow(Boolean(conversation.startedAt));
  const elapsed = conversation.startedAt
    ? Math.max(0, now - conversation.startedAt)
    : 0;
  const userMessages = conversation.messages.filter(
    (message) => message.role === "user",
  );
  const agentMessages = conversation.messages.filter(
    (message) => message.role === "agent",
  );
  const lastUser = userMessages[userMessages.length - 1]?.text ?? quote ?? "";
  const lastAgent = agentMessages[agentMessages.length - 1]?.text ?? "";
  const speaking =
    conversation.status === "listening" && conversation.phase === "speaking";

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
    <View style={[styles.overlay, { paddingTop: insets.top + spacing.md2 }]}>
      <View style={styles.topRow}>
        <Text style={styles.topLabel}>
          Ask{documentTitle ? ` · ${documentTitle}` : ""}
        </Text>
        <View style={styles.timer}>
          <View style={styles.timerDot} />
          <Text style={styles.timerText}>{formatTimer(elapsed)}</Text>
        </View>
      </View>

      {lastUser ? (
        <Text numberOfLines={4} style={styles.userQuote}>
          “{lastUser}”
        </Text>
      ) : null}

      <View style={styles.visualizer}>
        <DotMatrix active={speaking} />
      </View>

      <View style={styles.bottom}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.agentScroll}
        >
          <Text style={styles.agentText}>
            {lastAgent ||
              (conversation.status === "connecting"
                ? "Connecting to Dialogos"
                : conversation.status === "error"
                  ? (conversation.error ?? "The voice conversation failed.")
                  : "Listening for your question")}
          </Text>
        </ScrollView>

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
          <Pressable
            accessibilityLabel="Type instead"
            accessibilityRole="button"
            onPress={() => setTypeOpen((open) => !open)}
            style={styles.circleButton}
          >
            <KeyboardIcon color={colors.ink} />
          </Pressable>

          <Pressable
            accessibilityLabel="Interrupt"
            accessibilityRole="button"
            onPress={conversation.interrupt}
            style={styles.interruptPill}
          >
            {[0, 1, 2, 3, 4, 5, 6].map((dot) => (
              <View key={dot} style={styles.pillDot} />
            ))}
          </Pressable>

          <Pressable
            accessibilityLabel="End voice conversation"
            accessibilityRole="button"
            onPress={onEnd}
            style={styles.circleButton}
          >
            <CloseIcon color={colors.ink} />
          </Pressable>
        </View>

        <Text style={styles.interruptLabel}>Tap to interrupt</Text>

        <Pressable
          accessibilityRole="button"
          onPress={onMinimize}
          style={styles.minimizeRow}
        >
          <Text style={styles.minimizeText}>
            Minimize{pageLabel ? ` · ${pageLabel}` : ""}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topLabel: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.muted,
  },
  timer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timerDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  timerText: {
    fontFamily: fonts.uiMedium,
    fontSize: 12,
    color: colors.ink,
  },
  userQuote: {
    marginTop: spacing.lg,
    fontFamily: fonts.displayItalic,
    fontSize: 21,
    lineHeight: 28,
    color: colors.muted,
  },
  visualizer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  bottom: {
    gap: spacing.sm,
  },
  agentScroll: {
    maxHeight: 170,
  },
  agentText: {
    fontFamily: fonts.uiSemibold,
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  typeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  typeInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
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
    marginTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  circleButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.raised,
  },
  interruptPill: {
    flex: 1,
    maxWidth: 236,
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: colors.accent,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accentInk,
  },
  interruptLabel: {
    textAlign: "center",
    fontFamily: fonts.ui,
    fontSize: 11.5,
    color: colors.muted,
  },
  minimizeRow: {
    alignItems: "center",
    paddingTop: 2,
  },
  minimizeText: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.faint,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

