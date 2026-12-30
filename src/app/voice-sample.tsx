import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioStream } from "expo-audio";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChevronLeftIcon, PauseIcon, PlayIcon, TrashIcon } from "@/components/icons";
import { usePreferences } from "@/context/PreferencesContext";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";
import { decodeWavPcm16 } from "@/documents/decodeWavPcm16";
import { ensureDefaultVoiceUri } from "@/preparation/defaultVoice";
import { fonts, darkColors, lightColors, type ThemeColors } from "@/theme";

type Mode = "idle" | "recording" | "review";

function formatSeconds(value: number) {
  const total = Math.max(0, Math.floor(value));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function ensureVoiceDir() {
  const dir = new Directory(Paths.document, "voice-sample");
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function copyToAppStorage(uri: string, name: string) {
  const source = new File(uri);
  const target = new File(ensureVoiceDir(), name);
  try {
    if (target.exists) {
      target.delete();
    }
  } catch {
    // ignore
  }
  source.copy(target);
  return target;
}

async function readWavDuration(uri: string) {
  const file = new File(uri);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoded = decodeWavPcm16(bytes);
  const channels = decoded.channels || 1;
  const frames = decoded.samples.length / channels;
  return decoded.sampleRate > 0 ? frames / decoded.sampleRate : 0;
}


export default function VoiceSampleScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const { stream } = useAudioStream({
    sampleRate: 24000,
    channels: 1,
    encoding: "int16",
  });
  const recordingStartRef = useRef(0);
  const [mode, setMode] = useState<Mode>("idle");
  const [draftUri, setDraftUri] = useState<string | null>(null);
  const [draftDuration, setDraftDuration] = useState(0);
  const [tick, setTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [defaultUri, setDefaultUri] = useState<string | null>(null);

  const savedUri = preferences.narrationVoiceSampleUri;
  const hasCustom = Boolean(savedUri);
  const savedName = hasCustom
    ? preferences.narrationVoiceSampleName || "My voice"
    : "Default voice";

  const previewUri = draftUri ?? savedUri ?? defaultUri ?? null;
  const player = useAudioPlayer(previewUri ?? undefined);

  useEffect(() => {
    void ensureDefaultVoiceUri()
      .then(setDefaultUri)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!savedUri) return;
    void readWavDuration(savedUri).catch(() => {
      updatePreferences({
        narrationVoiceSampleUri: null,
        narrationVoiceSampleName: "Default voice",
        narrationVoiceId: "default",
      });
    });
  }, [savedUri, updatePreferences]);

  useEffect(() => {
    if (mode !== "recording") return;
    const id = setInterval(() => {
      setTick((value) => value + 1);
      if (recordingStartRef.current > 0) {
        setDraftDuration((Date.now() - recordingStartRef.current) / 1000);
      }
    }, 250);
    return () => clearInterval(id);
  }, [mode]);

  const shownTime = useMemo(() => {
    if (mode === "recording") {
      return formatSeconds(draftDuration || tick / 4);
    }
    if (mode === "review") {
      return formatSeconds(draftDuration);
    }
    return "0:00";
  }, [draftDuration, mode, tick]);

  async function startRecording() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Microphone access", "Allow microphone access to record a voice sample.");
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await stream.start();
      await stream.startFileRecordingAsync({ format: "wav", directory: "cache" });
      recordingStartRef.current = Date.now();
      setDraftDuration(0);
      setTick(0);
      setDraftUri(null);
      setMode("recording");
    } catch {
      try {
        stream.stop();
      } catch {
        // ignore
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      Alert.alert("Recording", "The recording could not start.");
    }
  }

  async function stopRecording() {
    try {
      const result = await stream.stopFileRecordingAsync();
      stream.stop();
      recordingStartRef.current = 0;
      setDraftUri(result.uri);
      setDraftDuration(result.duration);
      setMode(result.uri ? "review" : "idle");
    } catch {
      try {
        stream.stop();
      } catch {
        // ignore
      }
      recordingStartRef.current = 0;
      setMode("idle");
      Alert.alert("Recording", "The recording could not finish.");
    } finally {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    }
  }

  async function importWav() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["audio/wav", "audio/x-wav", "audio/*"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      const duration = await readWavDuration(asset.uri);
      setDraftUri(asset.uri);
      setDraftDuration(duration);
      setMode("review");
    } catch {
      Alert.alert("Import WAV", "Choose a 16-bit PCM WAV file.");
    }
  }

  function playPreview() {
    if (!previewUri) return;
    try {
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
        return;
      }
      player.seekTo(0);
      player.play();
      setIsPlaying(true);
    } catch {
      // ignore
    }
  }

  async function saveSample() {
    if (!draftUri) return;
    try {
      await readWavDuration(draftUri);
    } catch {
      Alert.alert("Voice sample", "Choose a 16-bit PCM WAV file.");
      return;
    }
    const saved = copyToAppStorage(draftUri, "my-voice.wav");
    updatePreferences({
      narrationVoiceSampleUri: saved.uri,
      narrationVoiceSampleName: "My voice",
      narrationVoiceId: `custom:${Date.now()}`,
    });
    setDraftUri(null);
    setMode("idle");
    router.back();
  }

  function removeSample() {
    updatePreferences({
      narrationVoiceSampleUri: null,
      narrationVoiceSampleName: "Default voice",
      narrationVoiceId: "default",
    });
    setDraftUri(null);
    setMode("idle");
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable accessibilityLabel="Back to settings" accessibilityRole="button" onPress={() => router.back()} style={styles.topBarSide}>
          <ChevronLeftIcon color={colors.ink} size={18} />
        </Pressable>
        <Text style={styles.topBarTitle}>Settings</Text>
        <View style={styles.topBarSide} />
      </View>

      <View style={styles.head}>
        <Text style={styles.title}>Voice sample</Text>
      </View>

      <View style={styles.currentBlock}>
        <Text style={styles.kicker}>Current sample</Text>
        <View style={styles.currentRow}>
          <View style={styles.currentText}>
            <Text numberOfLines={1} style={styles.currentName}>{savedName}</Text>
            {hasCustom ? <Text style={styles.currentDur}>Saved</Text> : null}
          </View>
          {hasCustom ? (
            <Pressable accessibilityLabel="Remove sample" accessibilityRole="button" onPress={removeSample} style={styles.removeButton}>
              <TrashIcon color={colors.danger} size={17} />
            </Pressable>
          ) : null}
          <Pressable accessibilityLabel="Play sample" accessibilityRole="button" onPress={playPreview} style={styles.playCircle}>
            {isPlaying ? <PauseIcon color={colors.accentInk} size={15} /> : <PlayIcon color={colors.accentInk} size={15} />}
          </Pressable>
        </View>
      </View>

      <View style={styles.center}>
        {mode === "review" ? (
          <View style={styles.reviewRow}>
            <Pressable accessibilityLabel="Play recording" accessibilityRole="button" onPress={playPreview} style={styles.bigPlay}>
              {isPlaying ? <PauseIcon color={colors.accentInk} size={19} /> : <PlayIcon color={colors.accentInk} size={19} />}
            </Pressable>
            <Text style={styles.time}>{shownTime}</Text>
          </View>
        ) : (
          <Text style={styles.time}>{shownTime}</Text>
        )}
        {mode === "recording" ? (
          <View style={styles.recordingState}>
            <View style={styles.dot} />
            <Text style={styles.recordingLabel}>Recording</Text>
          </View>
        ) : null}
        {mode === "review" ? (
          <Pressable accessibilityRole="button" onPress={() => { setMode("idle"); setDraftUri(null); setDraftDuration(0); }} style={styles.againButton}>
            <Text style={styles.againLabel}>Record again</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        {mode === "idle" ? (
          <Pressable accessibilityRole="button" onPress={() => void startRecording()} style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}>
            <Text style={styles.mainButtonLabel}>Record</Text>
          </Pressable>
        ) : null}
        {mode === "recording" ? (
          <Pressable accessibilityRole="button" onPress={() => void stopRecording()} style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}>
            <Text style={styles.mainButtonLabel}>Stop</Text>
          </Pressable>
        ) : null}
        {mode === "review" ? (
          <Pressable accessibilityRole="button" onPress={() => void saveSample()} style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}>
            <Text style={styles.mainButtonLabel}>{hasCustom ? "Replace sample" : "Save sample"}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" disabled={mode === "recording"} onPress={() => void importWav()} style={({ pressed }) => [styles.importButton, mode === "recording" && styles.disabled, pressed && mode !== "recording" && styles.pressed]}>
          <Text style={styles.importLabel}>Import WAV</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.ground },
    topBar: { height: 56, paddingHorizontal: 22, paddingTop: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    topBarSide: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    topBarTitle: { fontFamily: fonts.uiSemibold, fontSize: 8.6, letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted },
    head: { paddingHorizontal: 22, paddingTop: 2 },
    title: { fontFamily: fonts.uiSemibold, fontSize: 27, lineHeight: 30, letterSpacing: -0.8, color: colors.ink },
    currentBlock: { marginTop: 20, marginHorizontal: 22, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingTop: 13, paddingBottom: 12 },
    kicker: { fontFamily: fonts.uiSemibold, fontSize: 8.6, letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted },
    currentRow: { marginTop: 9, flexDirection: "row", alignItems: "center", gap: 12 },
    currentText: { flex: 1, minWidth: 0 },
    currentName: { fontFamily: fonts.displayMedium, fontSize: 24, lineHeight: 28, letterSpacing: -0.2, color: colors.ink },
    currentDur: { marginTop: 3, fontFamily: fonts.uiSemibold, fontSize: 8.6, letterSpacing: 1.2, textTransform: "uppercase", color: colors.muted },
    removeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    playCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 6 },
    time: { fontFamily: fonts.uiSemibold, fontSize: 34, lineHeight: 34, letterSpacing: -0.7, color: colors.ink },
    recordingState: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
    recordingLabel: { fontFamily: fonts.uiSemibold, fontSize: 9, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
    reviewRow: { flexDirection: "row", alignItems: "center", gap: 16 },
    bigPlay: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    againButton: { minHeight: 40, marginTop: 8, paddingHorizontal: 10, justifyContent: "center" },
    againLabel: { fontFamily: fonts.uiSemibold, fontSize: 10, letterSpacing: 0.2, color: colors.muted },
    actions: { paddingHorizontal: 22, gap: 10 },
    mainButton: { height: 46, borderRadius: 6, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
    mainButtonLabel: { fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.2, color: colors.ground },
    importButton: { height: 46, borderRadius: 6, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
    importLabel: { fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.2, color: colors.ink },
    pressed: { opacity: 0.82 },
    disabled: { opacity: 0.4 },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
