import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ActionButton } from "@/components/ActionButton";
import { AppMenu } from "@/components/AppMenu";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ProgressBar } from "@/components/ProgressBar";
import {
  CheckIcon,
  ChevronLeftIcon,
  MoreIcon,
  ServerIcon,
} from "@/components/icons";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { formatDuration } from "@/documents/format";
import type { StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { useNow } from "@/hooks/useNow";
import { audioTimeEstimate } from "@/preparation/types";
import {
  fonts,
  radii,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { documentTypeLabel } from "@/documents/kinds";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

function kindLabel(document: StoredDocument) {
  return documentTypeLabel(document.kind, document.fileName);
}

function activeMeta(document: StoredDocument | undefined) {
  if (!document) {
    return "Nothing is running";
  }

  const parts = [kindLabel(document)];

  if (document.pageCount !== null) {
    parts.push(
      `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`,
    );
  }

  if (document.kind === "audiobook" && document.chapters) {
    parts.push(
      `${document.chapters.length} ${
        document.chapters.length === 1 ? "chapter" : "chapters"
      }`,
    );
  }

  return parts.join(" · ");
}

function prepareLabel(status: StoredDocument["status"]) {
  switch (status) {
    case "markdown_ready":
      return "Prepare audio";
    case "audio_ready":
      return "Match words";
    case "audio_failed":
      return "Resume audio";
    case "timestamps_failed":
      return "Resume matching";
    default:
      return "Resume preparation";
  }
}

function StageRow({
  number,
  name,
  percent,
  done,
  active,
  failed = false,
}: {
  number: string;
  name: string;
  percent: number;
  done: boolean;
  active: boolean;
  failed?: boolean;
}) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const label = failed ? "Failed" : done ? "Done" : percent > 0 ? `${Math.round(percent)}%` : "Waiting";

  return (
    <View style={styles.stageRow}>
      <Text style={[styles.stageNumber, failed ? styles.stageDanger : null]}>{number}</Text>
      <Text style={[styles.stageName, active ? styles.stageNameActive : null]}>
        {name}
      </Text>
      <View style={styles.stageRight}>
        <Text
          style={[
            styles.stageState,
            failed ? styles.stageDanger : done ? styles.stageStateDone : active ? styles.stageStateActive : null,
          ]}
        >
          {label}
        </Text>
        {done && !failed ? (
          <CheckIcon color={colors.accent} size={14} />
        ) : failed ? (
          <View style={styles.stageDotDanger} />
        ) : active && percent > 0 ? (
          <View style={styles.stageDot} />
        ) : null}
      </View>
    </View>
  );
}

function DocumentGroup({
  title,
  documents,
  busy,
  onPrepare,
  onRetry,
  onOpen,
}: {
  title: string;
  documents: StoredDocument[];
  busy: boolean;
  onPrepare: (documentId: string) => void;
  onRetry: (documentId: string) => void;
  onOpen: (document: StoredDocument) => void;
}) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  if (documents.length === 0) {
    return null;
  }

  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      {documents.map((document) => {
        const needsRetry = document.status === "extraction_failed";
        const needsPrepare =
          document.status === "markdown_ready" ||
          document.status === "audio_ready" ||
          document.status === "audio_failed" ||
          document.status === "timestamps_failed";

        return (
          <View key={document.id} style={styles.docCard}>
            <View style={styles.docCardHead}>
              <Text numberOfLines={1} style={styles.docCardTitle}>
                {document.title}
              </Text>
              <DocumentStatusBadge status={document.status} />
            </View>
            {document.errorMessage ? (
              <Text style={styles.docCardError}>{document.errorMessage}</Text>
            ) : null}
            <View style={styles.docActions}>
              {needsRetry ? (
                <ActionButton
                  disabled={busy}
                  label="Retry extraction"
                  onPress={() => onRetry(document.id)}
                />
              ) : null}
              {needsPrepare ? (
                <ActionButton
                  disabled={busy}
                  label={prepareLabel(document.status)}
                  onPress={() => onPrepare(document.id)}
                />
              ) : null}
              {isDocumentReadable(document.status) ? (
                <ActionButton label="Read" onPress={() => onOpen(document)} />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function PreparationScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const { preferences } = usePreferences();
  const {
    documents,
    activeJob,
    activeAudioJob,
    isImporting,
    retryDocument,
    prepareDocumentAudio,
    stopAudioPreparation,
    openDocument,
  } = useDocuments();
  const [error, setError] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const now = useNow(Boolean(activeAudioJob));

  const failedDocuments = documents.filter(
    (document) => document.status === "extraction_failed",
  );
  const textReadyDocuments = documents.filter(
    (document) => document.status === "markdown_ready",
  );
  const audioReadyDocuments = documents.filter(
    (document) => document.status === "audio_ready",
  );
  const audioFailedDocuments = documents.filter(
    (document) => document.status === "audio_failed",
  );
  const timestampFailedDocuments = documents.filter(
    (document) => document.status === "timestamps_failed",
  );
  const narrationReadyDocuments = documents.filter(
    (document) => document.status === "narration_ready",
  );
  const busy = Boolean(activeJob) || Boolean(activeAudioJob) || isImporting;
  const audioEstimate = activeAudioJob
    ? audioTimeEstimate(activeAudioJob, now)
    : null;
  const hasActiveJob = Boolean(activeJob || activeAudioJob);
  const activeDocumentId =
    activeAudioJob?.documentId ?? activeJob?.documentId ?? null;
  const activeDocument = activeDocumentId
    ? documents.find((document) => document.id === activeDocumentId)
    : undefined;

  const overallPercent = activeAudioJob
    ? activeAudioJob.percent
    : (activeJob?.percent ?? 0);
  const audioTotal = activeAudioJob?.totalParagraphs ?? 0;

  const hint = activeAudioJob
    ? audioEstimate?.remainingMs !== null &&
      audioEstimate?.remainingMs !== undefined &&
      audioEstimate.remainingMs > 0
      ? `About ${formatDuration(audioEstimate.remainingMs)} left`
      : activeAudioJob.message
    : (activeJob?.message ?? "");
  const footLeft = activeAudioJob
    ? activeAudioJob.stage === "audio"
      ? `${activeAudioJob.audioReady} of ${audioTotal} paragraphs voiced`
      : `${activeAudioJob.timestampsReady} of ${audioTotal} paragraphs timed`
    : activeJob
      ? activeJob.totalPages > 0
        ? `${Math.min(activeJob.page, activeJob.totalPages)} of ${activeJob.totalPages} pages parsed into Markdown`
        : "Parsing the PDF into Markdown"
      : "Nothing is running";

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  }

  function showOptions() {
    setOptionsOpen(true);
  }

  async function handleRetry(documentId: string) {
    setError(null);

    try {
      await retryDocument(documentId);
    } catch (retryError) {
      setError(
        retryError instanceof Error
          ? retryError.message
          : "Dialogos could not retry extraction. Try again.",
      );
    }
  }

  async function handlePrepareAudio(documentId: string) {
    setError(null);

    try {
      await prepareDocumentAudio(documentId);
    } catch (prepareError) {
      setError(
        prepareError instanceof Error
          ? prepareError.message
          : "Dialogos could not prepare audio. Try again.",
      );
    }
  }

  function handleOpen(document: StoredDocument) {
    if (!isDocumentReadable(document.status)) {
      return;
    }

    void openDocument(document.id);
    router.dismissTo({
      pathname: "/reader",
      params: { documentId: document.id },
    });
  }

  const paragraphsTotal =
    activeAudioJob?.totalParagraphs ?? activeDocument?.audioParagraphCount ?? 0;
  const blockingErrorDoc = documents.find(
    (document) =>
      document.errorMessage === "The narration model is not downloaded." ||
      document.errorMessage === "The voice sample is missing.",
  );
  const blockingMessage =
    error === "The narration model is not downloaded." ||
    error === "The voice sample is missing."
      ? error
      : blockingErrorDoc?.errorMessage ?? null;
  const stageOnePercent = activeJob
    ? activeJob.percent
    : activeDocument
      ? 100
      : 0;
  const stageTwoPercent = activeAudioJob
    ? paragraphsTotal > 0
      ? (activeAudioJob.audioReady / paragraphsTotal) * 100
      : 0
    : activeDocument?.audioParagraphCount
      ? ((activeDocument.audioParagraphsReady ?? 0) /
          activeDocument.audioParagraphCount) *
        100
      : 0;
  const stageThreePercent =
    activeAudioJob && paragraphsTotal > 0
      ? (activeAudioJob.timestampsReady / paragraphsTotal) * 100
      : 0;

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.appBar}>
        <Pressable
          accessibilityLabel="Back to library"
          accessibilityRole="button"
          onPress={goBack}
          style={styles.abPlain}
        >
          <ChevronLeftIcon color={colors.ink} size={18} />
        </Pressable>
        <Text style={styles.abTitleText}>Preparing</Text>
        <Pressable
          accessibilityLabel="Preparation options"
          accessibilityRole="button"
          onPress={showOptions}
          style={styles.abPlain}
        >
          <MoreIcon color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text numberOfLines={2} style={styles.docTitle}>
          {activeDocument?.title ?? "Preparation"}
        </Text>
        <Text style={styles.docMeta}>{activeMeta(activeDocument)}</Text>

        {hasActiveJob ? (
          <View style={styles.overallBlock}>
            <View style={styles.overallTop}>
              <Text style={styles.overallLabel}>Overall</Text>
              <Text style={styles.overallValue}>
                {Math.round(overallPercent)}%
              </Text>
            </View>
            <ProgressBar percent={overallPercent} />
            <View style={styles.overallFoot}>
              <Text style={styles.footLeft}>{footLeft}</Text>
              <Text style={styles.footRight}>{hint}</Text>
            </View>
          </View>
        ) : null}

        {error && !blockingMessage ? (
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
        ) : null}

        {blockingMessage ? (
          <View style={styles.blockingBox}>
            <Text style={styles.blockingText}>{blockingMessage}</Text>
          </View>
        ) : null}

        <View style={styles.stageRows}>
          <StageRow
            active={activeJob !== null}
            done={stageOnePercent >= 100}
            name="Text extraction"
            number="01"
            percent={stageOnePercent}
          />
          <StageRow
            active={activeAudioJob?.stage === "audio"}
            done={
              stageTwoPercent >= 100 &&
              (activeAudioJob?.totalParagraphs ?? 0) > 0
            }
            failed={Boolean(blockingMessage)}
            name="Audio generation"
            number="02"
            percent={stageTwoPercent}
          />
          <StageRow
            active={activeAudioJob?.stage === "timestamps"}
            done={
              stageThreePercent >= 100 &&
              (activeAudioJob?.totalParagraphs ?? 0) > 0
            }
            name="Word timestamps"
            number="03"
            percent={stageThreePercent}
          />
        </View>

        {hasActiveJob ? (
          <View style={styles.monitor}>
            <View style={styles.monitorRow}>
              <Text style={styles.monitorLabel}>Audio</Text>
              <Text style={styles.monitorValue}>
                {activeAudioJob
                  ? `${activeAudioJob.audioReady} of ${activeAudioJob.totalParagraphs}`
                  : activeJob
                    ? "Waiting"
                    : ""}
              </Text>
            </View>
            <View style={styles.monitorRow}>
              <Text style={styles.monitorLabel}>Timestamps</Text>
              <Text style={styles.monitorValue}>
                {activeAudioJob
                  ? `${activeAudioJob.timestampsReady} of ${activeAudioJob.totalParagraphs}`
                  : activeJob
                    ? "Waiting"
                    : ""}
              </Text>
            </View>
            <View style={styles.monitorRow}>
              <Text style={styles.monitorLabel}>Playable now</Text>
              <Text style={styles.monitorValue}>
                {activeDocument?.readyParagraphs ?? 0} paragraphs
              </Text>
            </View>
            <View style={styles.monitorRow}>
              <Text style={styles.monitorLabel}>Elapsed</Text>
              <Text style={styles.monitorValue}>
                {audioEstimate
                  ? formatDuration(audioEstimate.elapsedMs)
                  : "0 s"}
                {audioEstimate?.remainingMs !== null &&
                audioEstimate?.remainingMs !== undefined
                  ? `, about ${formatDuration(audioEstimate.remainingMs)} left`
                  : ""}
              </Text>
            </View>
            <Text style={styles.monitorMessage}>
              {activeAudioJob?.message ?? activeJob?.message ?? ""}
            </Text>
            {activeAudioJob ? (
              <Pressable
                accessibilityRole="button"
                onPress={stopAudioPreparation}
                style={styles.monitorStop}
              >
                <Text style={styles.monitorStopText}>Stop preparation</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.server}>
          <ServerIcon color={colors.ink} size={18} />
          <View style={styles.serverCopy}>
            <Text style={styles.serverTitle}>Pocket TTS server</Text>
            <Text numberOfLines={1} style={styles.serverAddr}>
              {preferences.ttsServerUrl || "Not set"} ·{" "}
              {(preferences.narrationVoiceId || "default").toUpperCase()}
            </Text>
          </View>
          <View style={styles.serverState}>
            <View
              style={[
                styles.serverStateDot,
                preferences.ttsServerUrl ? styles.serverStateDotOn : null,
              ]}
            />
            <Text
              style={[
                styles.serverStateText,
                preferences.ttsServerUrl ? styles.serverStateTextOn : null,
              ]}
            >
              {preferences.ttsServerUrl
                ? activeAudioJob
                  ? "Connected"
                  : "Configured"
                : "Not set"}
            </Text>
          </View>
        </View>

        <DocumentGroup
          busy={busy}
          documents={failedDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Needs retry"
        />
        <DocumentGroup
          busy={busy}
          documents={audioFailedDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Audio needs resume"
        />
        <DocumentGroup
          busy={busy}
          documents={timestampFailedDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Timestamps need resume"
        />
        <DocumentGroup
          busy={busy}
          documents={textReadyDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Text ready"
        />
        <DocumentGroup
          busy={busy}
          documents={audioReadyDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Audio ready"
        />
        <DocumentGroup
          busy={busy}
          documents={narrationReadyDocuments}
          onOpen={handleOpen}
          onPrepare={(documentId) => void handlePrepareAudio(documentId)}
          onRetry={(documentId) => void handleRetry(documentId)}
          title="Narration ready"
        />

        {documents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nothing in preparation</Text>
            <Text style={styles.emptyText}>
              Import a PDF or an EPUB from the Library to start.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {blockingMessage ? (
        <View style={styles.bottomAction}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push(
                blockingMessage === "The voice sample is missing."
                  ? "/voice-sample"
                  : "/settings",
              )
            }
            style={({ pressed }) => [styles.mainAction, pressed && styles.pressed]}
          >
            <Text style={styles.mainActionLabel}>
              {blockingMessage === "The voice sample is missing."
                ? "Open Voice sample"
                : "Open Settings"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <AppMenu
        items={[
          { label: "Back to library", onPress: goBack },
          ...(activeAudioJob
            ? [
                {
                  label: "Stop preparation",
                  tone: "danger" as const,
                  onPress: stopAudioPreparation,
                },
              ]
            : []),
        ]}
        onClose={() => setOptionsOpen(false)}
        title="Preparation"
        visible={optionsOpen}
      />

      {hasActiveJob ? (
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={activeAudioJob ? stopAudioPreparation : goBack}
            style={({ pressed }) => [
              styles.footerButton,
              pressed && styles.footerButtonPressed,
            ]}
          >
            <Text style={styles.footerButtonText}>
              {activeAudioJob ? "Pause preparation" : "Back to library"}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.ground,
    },
    appBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 56,
      paddingHorizontal: spacing.md2,
    },
    abButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
    },
    abTitle: {
      alignItems: "center",
      gap: 3,
    },
    abEyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.accent,
    },
    abPage: {
      fontFamily: fonts.mono,
      fontSize: 9,
      letterSpacing: 0.9,
      textTransform: "uppercase",
      color: colors.faint,
    },
    content: {
      paddingHorizontal: spacing.md2,
      paddingTop: 4,
      paddingBottom: spacing.lg,
    },
    docHead: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      gap: 12,
    },
    docHeadText: {
      flex: 1,
    },
    docTitle: {
      fontFamily: fonts.displayLight,
      fontSize: 38,
      lineHeight: 38,
      letterSpacing: -1.14,
      color: colors.ink,
    },
    docMeta: {
      marginTop: 8,
      fontFamily: fonts.mono,
      fontSize: 10.5,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: colors.muted,
    },
    eyebrow: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    overall: {
      marginTop: 16,
      borderRadius: radii.lg,
      borderColor: colors.line,
      borderWidth: 1,
      paddingTop: 24,
      paddingHorizontal: 20,
      paddingBottom: 20,
      overflow: "hidden",
    },
    overallTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    stageLabel: {
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      letterSpacing: 0.85,
      textTransform: "uppercase",
      color: colors.faint,
    },
    big: {
      marginTop: 14,
      fontFamily: fonts.displayLight,
      fontSize: 88,
      lineHeight: 80,
      letterSpacing: -3.96,
      color: colors.accent,
    },
    hint: {
      marginTop: 10,
      fontFamily: fonts.ui,
      fontSize: 13.5,
      lineHeight: 20,
      color: colors.muted,
    },
    overallFoot: {
      marginTop: 13,
      flexDirection: "row",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    footLeft: {
      flex: 1,
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      lineHeight: 13,
      letterSpacing: 0.66,
      textTransform: "uppercase",
      color: colors.muted,
    },
    footRight: {
      fontFamily: fonts.monoMedium,
      fontSize: 9.5,
      lineHeight: 13,
      letterSpacing: 0.66,
      textTransform: "uppercase",
      color: colors.faint,
    },
    stageLine: {
      marginTop: 12,
      borderRadius: radii.lg,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      paddingVertical: 22,
      paddingHorizontal: 18,
      overflow: "hidden",
    },
    stageRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 36,
    },
    step: {
      width: 19,
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 0.6,
      color: colors.accent,
    },
    stageName: {
      fontFamily: fonts.display,
      fontSize: 24,
      lineHeight: 24,
      letterSpacing: -0.48,
      color: colors.ink,
    },
    stageBar: {
      flex: 1,
      minWidth: 36,
      marginLeft: 2,
    },
    stageValue: {
      width: 38,
      textAlign: "right",
      fontFamily: fonts.monoMedium,
      fontSize: 11,
      letterSpacing: 0.44,
      color: colors.accent,
    },
    monitor: {
      marginTop: spacing.md,
      gap: 6,
      borderRadius: radii.md,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.sm2,
    },
    monitorRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    monitorLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 9,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    monitorValue: {
      fontFamily: fonts.mono,
      fontSize: 9.5,
      letterSpacing: 0.3,
      color: colors.ink,
    },
    monitorMessage: {
      marginTop: 2,
      fontFamily: fonts.ui,
      fontSize: 12,
      lineHeight: 18,
      color: colors.muted,
    },
    monitorStop: {
      alignSelf: "flex-start",
      paddingVertical: 4,
    },
    monitorStopText: {
      fontFamily: fonts.uiMedium,
      fontSize: 11,
      color: colors.accent,
      textDecorationLine: "underline",
    },
    server: {
      marginTop: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      paddingVertical: 11,
      paddingHorizontal: 14,
      borderRadius: radii.md,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: "rgba(22, 22, 19, 0.62)",
    },
    serverIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.raised,
      borderColor: colors.line,
      borderWidth: 1,
    },
    serverCopy: {
      flex: 1,
      minWidth: 0,
    },
    serverTitle: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      lineHeight: 16,
      color: colors.ink,
    },
    serverAddr: {
      marginTop: 2,
      fontFamily: fonts.mono,
      fontSize: 9.5,
      letterSpacing: 0.3,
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
    serverDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.muted,
    },
    serverDotOn: {
      backgroundColor: colors.accent,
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
    privacy: {
      marginTop: 12,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      paddingHorizontal: 2,
    },
    privacyText: {
      flex: 1,
      fontFamily: fonts.ui,
      fontSize: 11.5,
      lineHeight: 16.7,
      color: colors.faint,
    },
    group: {
      marginTop: spacing.lg,
      gap: spacing.sm,
    },
    groupTitle: {
      fontFamily: fonts.monoMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.accent,
    },
    docCard: {
      gap: spacing.sm,
      borderRadius: radii.md,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.sm2,
    },
    docCardHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    docCardTitle: {
      flex: 1,
      fontFamily: fonts.display,
      fontSize: 17,
      color: colors.ink,
    },
    docCardError: {
      fontFamily: fonts.ui,
      fontSize: 12,
      lineHeight: 18,
      color: colors.danger,
    },
    docActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    emptyCard: {
      marginTop: spacing.lg,
      gap: spacing.xs,
      borderRadius: radii.lg,
      borderColor: colors.line,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.md2,
    },
    emptyTitle: {
      fontFamily: fonts.display,
      fontSize: 19,
      color: colors.ink,
    },
    emptyText: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 20,
      color: colors.muted,
    },
    footer: {
      paddingTop: 8,
      paddingHorizontal: spacing.md2,
      paddingBottom: 18,
      backgroundColor: colors.ground,
      gap: 10,
    },
    footerNote: {
      textAlign: "center",
      fontFamily: fonts.ui,
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.muted,
    },

    abPlain: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    abTitleText: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    overallBlock: {
      marginTop: spacing.lg,
      gap: 10,
    },
    overallLabel: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    overallValue: {
      fontFamily: fonts.uiSemibold,
      fontSize: 40,
      lineHeight: 42,
      letterSpacing: -1.4,
      color: colors.ink,
    },
    stageRows: {
      marginTop: spacing.md,
      borderTopColor: colors.line,
      borderTopWidth: 1,
    },
    stageNumber: {
      width: 24,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.6,
      color: colors.faint,
    },
    stageNameActive: {
      color: colors.ink,
    },
    stageRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    stageState: {
      fontFamily: fonts.uiMedium,
      fontSize: 9.5,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.faint,
    },
    stageStateDone: {
      color: colors.muted,
    },
    stageStateActive: {
      color: colors.muted,
    },
    stageDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    stageDotDanger: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.danger,
    },
    stageDanger: {
      color: colors.danger,
    },
    serverState: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    serverStateDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.faint,
    },
    serverStateDotOn: {
      backgroundColor: colors.accent,
    },
    serverStateText: {
      fontFamily: fonts.uiSemibold,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.faint,
    },
    serverStateTextOn: {
      color: colors.ink,
    },
    footerButton: {
      height: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: colors.ink,
    },
    footerButtonPressed: {
      opacity: 0.85,
    },
    footerButtonText: {
      fontFamily: fonts.uiMedium,
      fontSize: 15,
      color: colors.ground,
    },
    blockingBox: {
      marginTop: 18,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
      borderRadius: 6,
      paddingVertical: 13,
      paddingHorizontal: 14,
    },
    blockingText: {
      fontFamily: fonts.uiMedium,
      fontSize: 13,
      lineHeight: 20,
      color: colors.danger,
    },
    bottomAction: {
      paddingHorizontal: 22,
      paddingBottom: 18,
      paddingTop: 10,
      backgroundColor: colors.ground,
    },
    mainAction: {
      height: 46,
      borderRadius: 6,
      backgroundColor: colors.ink,
      alignItems: "center",
      justifyContent: "center",
    },
    mainActionLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 0.2,
      color: colors.ground,
    },
    pressed: {
      opacity: 0.82,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
