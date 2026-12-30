import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { AppMenu, type AppMenuItem } from "@/components/AppMenu";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ImportSheet } from "@/components/ImportSheet";
import {
  NotesIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
} from "@/components/icons";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { StatusNotice } from "@/components/StatusNotice";
import { useDocuments, type PickedDocument } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { formatDuration } from "@/documents/format";
import { detectDocumentKind, documentTypeLabel } from "@/documents/kinds";
import type { DocumentKind, StoredDocument } from "@/documents/types";
import { isDocumentReadable, isNarrationStale } from "@/documents/types";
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
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

const introPoints = [
  "Import a PDF, an EPUB, an audiobook, HTML, or plain text.",
  "Read the original or listen in a cloned voice.",
  "Save passages to notes and ask about any part of a document.",
];

function kindLabel(document: StoredDocument) {
  return documentTypeLabel(document.kind, document.fileName);
}

function documentMeta(document: StoredDocument) {
  const parts: string[] = [kindLabel(document)];

  if (document.pageCount !== null) {
    parts.push(`${document.pageCount} PP`);
  }

  if (document.kind === "audiobook" && document.chapters) {
    parts.push(`${document.chapters.length} CH`);
  }

  if (document.kind === "audiobook") {
    parts.push("Original audio");
  } else if ((document.audioParagraphCount ?? 0) > 0) {
    const total = document.audioParagraphCount ?? 0;
    const ready = document.readyParagraphs ?? 0;
    parts.push(ready >= total ? "Audio ready" : `Audio ${ready} of ${total}`);
  } else {
    parts.push("No audio");
  }

  return parts.join(" · ");
}

function paragraphPercent(document: StoredDocument) {
  const total = document.audioParagraphCount ?? 0;
  const ready = document.audioParagraphsReady ?? 0;

  return total > 0 ? Math.round((ready / total) * 100) : 0;
}

function trailLabel(document: StoredDocument) {
  const total = document.audioParagraphCount ?? 0;
  const ready = document.readyParagraphs ?? 0;

  if (document.kind === "audiobook" || ready > 0 || total === 0) {
    if (document.kind === "audiobook") {
      return "Listen";
    }

    if (ready > 0) {
      return `${Math.round((ready / Math.max(1, total)) * 100)}%`;
    }
  }

  if (document.status === "markdown_ready") {
    return "Prepare";
  }

  if (
    document.status === "audio_ready" ||
    document.status === "timestamps_failed"
  ) {
    return "Match";
  }

  if (document.status === "audio_failed") {
    return "Resume";
  }

  if (
    document.status === "preparing_audio" ||
    document.status === "preparing_timestamps" ||
    document.status === "extracting"
  ) {
    return "Prep";
  }

  if (document.status === "extraction_failed") {
    return "Retry";
  }

  return "Read";
}

export default function LibraryScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const {
    documents,
    activeJob,
    activeAudioJob,
    isImporting,
    pickDocument,
    importPickedDocument,
    retryDocument,
    prepareDocumentAudio,
    stopAudioPreparation,
    deleteDocument,
  } = useDocuments();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [menuDocument, setMenuDocument] = useState<StoredDocument | null>(null);
  const [confirmDocument, setConfirmDocument] = useState<StoredDocument | null>(
    null,
  );
  const [pendingImport, setPendingImport] = useState<PickedDocument | null>(
    null,
  );
  const [pendingKind, setPendingKind] = useState<DocumentKind>("pdf");
  const now = useNow(Boolean(activeAudioJob));

  if (!preferences.hasSeenIntro) {
    return (
      <Screen
        title="Welcome to Dialogos"
        subtitle="Read, listen, and ask about the documents on your phone."
      >
        <View style={styles.introCard}>
          {introPoints.map((point, index) => (
            <View key={point} style={styles.pointRow}>
              <Text style={styles.pointNumber}>{index + 1}</Text>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
        </View>
        <PrimaryButton
          label="Open Library"
          onPress={() => {
            updatePreferences({ hasSeenIntro: true });
            router.push("/setup");
          }}
        />
      </Screen>
    );
  }

  if (!preferences.hasCompletedSetup) {
    return (
      <Screen
        title="Set up narration"
        subtitle="Download the model and choose a voice before you prepare a document."
      >
        <PrimaryButton label="Continue setup" onPress={() => router.push("/setup")} />
      </Screen>
    );
  }

  const normalizedQuery = query.trim().toLowerCase();
  const visibleDocuments = normalizedQuery
    ? documents.filter((document) =>
        document.title.toLowerCase().includes(normalizedQuery),
      )
    : documents;
  const busy = Boolean(activeJob) || Boolean(activeAudioJob) || isImporting;
  const audioEstimate = activeAudioJob
    ? audioTimeEstimate(activeAudioJob, now)
    : null;
  const continueDocument = documents.find(
    (document) =>
      (document.readyParagraphs ?? 0) > 0 || document.kind === "audiobook",
  );
  const continuePercent = continueDocument
    ? paragraphPercent(continueDocument)
    : 0;

  async function handleImport() {
    setError(null);

    try {
      const picked = await pickDocument();

      if (picked) {
        setPendingImport(picked);
        setPendingKind(detectDocumentKind(picked.name, picked.mimeType));
      }
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Dialogos could not open the file picker. Try again.",
      );
    }
  }

  async function handleConfirmImport() {
    if (!pendingImport) {
      return;
    }

    setError(null);

    try {
      await importPickedDocument(pendingImport, pendingKind);
      setPendingImport(null);
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Dialogos could not import the file. Try again.",
      );
    }
  }

  function handleOpen(document: StoredDocument) {
    if (!isDocumentReadable(document.status)) {
      setMenuDocument(document);
      return;
    }

    router.push({
      pathname: "/reader",
      params: { documentId: document.id },
    });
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

  const documentMenuItems: AppMenuItem[] = [];

  if (menuDocument) {
    if (isDocumentReadable(menuDocument.status)) {
      documentMenuItems.push({
        label: "Open",
        onPress: () => handleOpen(menuDocument),
      });
    }

    if (menuDocument.status === "markdown_ready") {
      documentMenuItems.push({
        label: "Prepare audio",
        onPress: () => void handlePrepareAudio(menuDocument.id),
      });
    }

    if (
      menuDocument.status === "audio_ready" ||
      menuDocument.status === "audio_failed" ||
      menuDocument.status === "timestamps_failed"
    ) {
      documentMenuItems.push({
        label: "Resume preparation",
        onPress: () => void handlePrepareAudio(menuDocument.id),
      });
    }

    if (isNarrationStale(menuDocument, preferences.narrationVoiceId)) {
      documentMenuItems.push({
        label: "Update audio",
        onPress: () => void handlePrepareAudio(menuDocument.id),
      });
    }

    if (menuDocument.status === "extraction_failed") {
      documentMenuItems.push({
        label: "Retry extraction",
        onPress: () => void handleRetry(menuDocument.id),
      });
    }

    if (
      activeAudioJob?.documentId !== menuDocument.id &&
      menuDocument.status !== "extracting"
    ) {
      documentMenuItems.push({
        label: "Delete",
        tone: "danger",
        onPress: () => setConfirmDocument(menuDocument),
      });
    }
  }

  return (
    <Screen title="Library" hideHeader>
      <View style={styles.topline}>
        <Text style={styles.brand}>DIALOGOS</Text>
        <View style={styles.topIcons}>
          <Pressable
            accessibilityLabel="Notes"
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.push("/notes")}
          >
            <NotesIcon color={colors.muted} size={19} />
          </Pressable>
          <Pressable
            accessibilityLabel="Import document"
            accessibilityRole="button"
            disabled={busy}
            hitSlop={8}
            onPress={() => void handleImport()}
            style={busy ? styles.disabled : undefined}
          >
            <PlusIcon color={colors.muted} size={21} />
          </Pressable>
          <Pressable
            accessibilityLabel="Settings"
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.push("/settings")}
          >
            <SettingsIcon color={colors.muted} size={20} />
          </Pressable>
        </View>
      </View>

      <Text style={styles.title}>Library</Text>
      <Text style={styles.subtitle}>
        {documents.length} {documents.length === 1 ? "DOCUMENT" : "DOCUMENTS"} ·
        ON THIS PHONE
      </Text>

      <View style={styles.searchRow}>
        <SearchIcon color={colors.muted} size={17} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder="Search documents by title"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={styles.searchInput}
          value={query}
        />
      </View>

      {error ? (
        <View style={styles.banner}>
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
        </View>
      ) : null}

      {continueDocument ? (
        <View>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionLabel}>Continue</Text>
            <Text style={styles.sectionValue}>{continuePercent}%</Text>
          </View>
          <View style={styles.continueRow}>
            <View style={styles.continueCover}>
              <Text style={styles.continueCoverText}>
                {continueDocument.title.slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.continueInfo}>
              <Text numberOfLines={1} style={styles.continueTitle}>
                {continueDocument.title}
              </Text>
              <Text numberOfLines={1} style={styles.continueMeta}>
                {kindLabel(continueDocument)} ·{" "}
                {Math.max(
                  0,
                  (continueDocument.audioParagraphCount ?? 0) -
                    (continueDocument.audioParagraphsReady ?? 0),
                )}{" "}
                PARAGRAPHS LEFT
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Open the player"
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/player",
                  params: { documentId: continueDocument.id },
                })
              }
              style={styles.playCircle}
            >
              <PlayIcon color={colors.accentInk} size={15} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionLabel}>Documents</Text>
        <Text style={styles.sectionValue}>Recent</Text>
      </View>

      {documents.length === 0 ? (
        <View style={styles.emptyBlock}>
          <Text style={styles.emptyTitle}>No documents yet</Text>
          <Text style={styles.emptyText}>
            Use the plus button to import a PDF, an EPUB, an audiobook, HTML, or
            plain text.
          </Text>
        </View>
      ) : null}

      {documents.length > 0 && visibleDocuments.length === 0 ? (
        <View style={styles.emptyBlock}>
          <Text style={styles.emptyTitle}>No matching documents</Text>
          <Text style={styles.emptyText}>
            Try a different title in the search field.
          </Text>
        </View>
      ) : null}

      {visibleDocuments.map((document) => {
        const voiceStale = isNarrationStale(
          document,
          preferences.narrationVoiceId,
        );
        const hasErrorNotice =
          Boolean(document.errorMessage) &&
          (document.status === "extraction_failed" ||
            document.status === "audio_failed" ||
            document.status === "timestamps_failed");

        return (
        <Pressable
          accessibilityRole="button"
          key={document.id}
          onLongPress={() => setMenuDocument(document)}
          onPress={() => handleOpen(document)}
          style={({ pressed }) => [styles.docRow, pressed && styles.pressed]}
        >
          <View style={styles.docMain}>
            <Text numberOfLines={2} style={styles.docTitle}>
              {document.title}
            </Text>
            <Text style={styles.docMeta}>{documentMeta(document)}</Text>
            {hasErrorNotice && document.errorMessage ? (
              <View style={styles.docNotice}>
                <StatusNotice compact message={document.errorMessage} />
              </View>
            ) : null}
            {voiceStale ? (
              <View style={styles.docNotice}>
                <StatusNotice
                  actionLabel="Update"
                  compact
                  label="Voice changed"
                  message="Update this audio to use the new voice."
                  onAction={() => void handlePrepareAudio(document.id)}
                />
              </View>
            ) : null}
          </View>
          {document.kind === "audiobook" ||
          (document.readyParagraphs ?? 0) > 0 ? (
            <Pressable
              accessibilityLabel="Open in the player"
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => router.push("/player")}
            >
              <Text style={styles.docTrail}>{trailLabel(document)}</Text>
            </Pressable>
          ) : document.status === "markdown_ready" ||
            document.status === "audio_ready" ||
            document.status === "audio_failed" ||
            document.status === "timestamps_failed" ? (
            <Pressable
              accessibilityLabel="Prepare this document for listening"
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handlePrepareAudio(document.id)}
              style={[styles.prepareChip, busy ? styles.disabled : null]}
            >
              <Text style={styles.prepareChipText}>{trailLabel(document)}</Text>
            </Pressable>
          ) : (
            <Text style={styles.docTrail}>{trailLabel(document)}</Text>
          )}
        </Pressable>
        );
      })}

      {documents.length > 0 ? <View style={styles.endRule} /> : null}

      {activeJob || activeAudioJob ? (
        <View style={styles.activeCard}>
          {activeJob ? (
            <>
              <Text style={styles.cardEyebrow}>Extracting document</Text>
              <Text style={styles.activeTitle}>{activeJob.title}</Text>
              <Text style={styles.progressMessage}>{activeJob.message}</Text>
              <ProgressBar percent={activeJob.percent} />
              <View style={styles.progressFooter}>
                <Text style={styles.progressDetail}>
                  {activeJob.totalPages > 0
                    ? `Page ${Math.min(activeJob.page, activeJob.totalPages)} of ${activeJob.totalPages}`
                    : activeJob.fileName}
                </Text>
                <Text style={styles.progressPercent}>{activeJob.percent}%</Text>
              </View>
            </>
          ) : null}
          {activeAudioJob ? (
            <>
              <Text style={styles.cardEyebrow}>
                {activeAudioJob.stage === "audio"
                  ? "Preparing audio"
                  : "Matching words"}
              </Text>
              <Text style={styles.activeTitle}>{activeAudioJob.title}</Text>
              <Text style={styles.progressMessage}>
                {activeAudioJob.message}
              </Text>
              <ProgressBar percent={activeAudioJob.percent} />
              <View style={styles.progressFooter}>
                <Text style={styles.progressDetail}>
                  {activeAudioJob.stage === "audio"
                    ? `Audio ${activeAudioJob.audioReady} of ${activeAudioJob.totalParagraphs}`
                    : `Timestamps ${activeAudioJob.timestampsReady} of ${activeAudioJob.totalParagraphs}`}
                </Text>
                <Text style={styles.progressPercent}>
                  {activeAudioJob.percent}%
                </Text>
              </View>
              {audioEstimate ? (
                <Text style={styles.progressDetail}>
                  Elapsed {formatDuration(audioEstimate.elapsedMs)}
                  {audioEstimate.remainingMs !== null
                    ? `, about ${formatDuration(audioEstimate.remainingMs)} left`
                    : ", estimating time left"}
                </Text>
              ) : null}
            </>
          ) : null}
          <View style={styles.actions}>
            <ActionButton
              label="Open Preparation"
              onPress={() => router.push("/preparation")}
            />
            {activeAudioJob ? (
              <ActionButton
                label="Stop"
                variant="danger"
                onPress={stopAudioPreparation}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {pendingImport ? (
        <ImportSheet
          allowedKinds={
            detectDocumentKind(pendingImport.name, pendingImport.mimeType) ===
            "audiobook"
              ? ["audiobook"]
              : ["pdf", "epub", "html", "text"]
          }
          importing={isImporting}
          kind={pendingKind}
          onChangeKind={setPendingKind}
          onCancel={() => setPendingImport(null)}
          onConfirm={() => void handleConfirmImport()}
          picked={pendingImport}
        />
      ) : null}

      <AppMenu
        items={documentMenuItems}
        onClose={() => setMenuDocument(null)}
        title={menuDocument?.title}
        visible={Boolean(menuDocument)}
      />

      <AppMenu
        items={[
          {
            label: "Delete",
            tone: "danger",
            onPress: () => {
              const target = confirmDocument;

              if (!target) {
                return;
              }

              void deleteDocument(target.id)
                .then(() => setError(null))
                .catch((deleteError: unknown) => {
                  setError(
                    deleteError instanceof Error
                      ? deleteError.message
                      : "Dialogos could not delete the document. Try again.",
                  );
                });
            },
          },
        ]}
        onClose={() => setConfirmDocument(null)}
        subtitle={`This removes ${confirmDocument?.title ?? "this document"} and all of its local data from this phone.`}
        title="Delete document?"
        visible={Boolean(confirmDocument)}
      />
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topline: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: spacing.sm,
    },
    brand: {
      fontFamily: fonts.uiSemibold,
      fontSize: 11,
      letterSpacing: 2,
      color: colors.muted,
    },
    topIcons: {
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
    },
    disabled: {
      opacity: 0.4,
    },
    pressed: {
      opacity: 0.7,
    },
    title: {
      marginTop: spacing.md,
      fontFamily: fonts.uiSemibold,
      fontSize: 44,
      lineHeight: 48,
      letterSpacing: -1.6,
      color: colors.ink,
    },
    subtitle: {
      marginTop: 6,
      fontFamily: fonts.uiMedium,
      fontSize: 11,
      letterSpacing: 1.2,
      color: colors.muted,
    },
    searchRow: {
      marginTop: spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderBottomColor: colors.line,
      borderBottomWidth: 1,
      paddingBottom: 14,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 0,
      fontFamily: fonts.ui,
      fontSize: 16,
      color: colors.ink,
    },
    banner: {
      marginTop: spacing.md,
    },
    sectionHead: {
      marginTop: spacing.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: 8,
    },
    sectionLabel: {
      fontFamily: fonts.uiSemibold,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    sectionValue: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.2,
      textTransform: "uppercase",
      color: colors.muted,
    },
    continueRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      borderTopColor: colors.line,
      borderTopWidth: 1,
      borderBottomColor: colors.line,
      borderBottomWidth: 1,
      paddingVertical: 14,
    },
    continueCover: {
      width: 64,
      height: 64,
      borderColor: colors.line,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    continueCoverText: {
      fontFamily: fonts.display,
      fontSize: 28,
      color: colors.ink,
    },
    continueInfo: {
      flex: 1,
      minWidth: 0,
      gap: 5,
    },
    continueTitle: {
      fontFamily: fonts.display,
      fontSize: 26,
      lineHeight: 28,
      color: colors.ink,
    },
    continueMeta: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    playCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
    },
    docRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 14,
      paddingVertical: 13,
    },
    docMain: {
      flex: 1,
      minWidth: 0,
    },
    docTitle: {
      fontFamily: fonts.display,
      fontSize: 27,
      lineHeight: 30,
      letterSpacing: -0.3,
      color: colors.ink,
    },
    docMeta: {
      marginTop: 6,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    prepareChip: {
      height: 30,
      justifyContent: "center",
      borderRadius: 999,
      borderColor: colors.accent,
      borderWidth: 1,
      backgroundColor: colors.accentSoft,
      paddingHorizontal: 12,
    },
    prepareChipText: {
      fontFamily: fonts.uiSemibold,
      fontSize: 9.5,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.accent,
    },
    docNotice: {
      marginTop: 8,
    },
    docTrail: {
      marginTop: 5,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    endRule: {
      height: 1,
      backgroundColor: colors.line,
      marginBottom: spacing.md,
    },
    emptyBlock: {
      paddingVertical: spacing.lg,
      gap: 6,
    },
    emptyTitle: {
      fontFamily: fonts.display,
      fontSize: 22,
      color: colors.ink,
    },
    emptyText: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 20,
      color: colors.muted,
    },
    activeCard: {
      marginTop: spacing.md,
      gap: spacing.sm,
      borderRadius: radii.lg,
      borderColor: colors.accent,
      borderWidth: 1,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    cardEyebrow: {
      fontFamily: fonts.uiSemibold,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.accent,
    },
    activeTitle: {
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 26,
      color: colors.ink,
    },
    progressMessage: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 20,
      color: colors.ink,
    },
    progressFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: spacing.sm,
    },
    progressDetail: {
      flex: 1,
      fontFamily: fonts.uiMedium,
      fontSize: 9.5,
      letterSpacing: 0.5,
      textTransform: "uppercase",
      color: colors.muted,
    },
    progressPercent: {
      fontFamily: fonts.uiSemibold,
      fontSize: 9.5,
      color: colors.accent,
    },
    actions: {
      marginTop: spacing.xs,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    introCard: {
      gap: spacing.md,
    },
    pointRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.md,
    },
    pointNumber: {
      width: 28,
      height: 28,
      borderRadius: 14,
      overflow: "hidden",
      textAlign: "center",
      lineHeight: 28,
      fontFamily: fonts.uiSemibold,
      fontSize: 12,
      color: colors.accentInk,
      backgroundColor: colors.accent,
    },
    pointText: {
      flex: 1,
      fontFamily: fonts.ui,
      fontSize: 15,
      lineHeight: 23,
      color: colors.ink,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
