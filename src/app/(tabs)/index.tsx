import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { SearchField } from "@/components/SearchField";
import { SectionLabel } from "@/components/SectionLabel";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import { availableStorageBytes } from "@/documents/files";
import {
  formatBytes,
  formatDocumentCount,
  formatDuration,
} from "@/documents/format";
import type { StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { useNow } from "@/hooks/useNow";
import { audioTimeEstimate } from "@/preparation/types";
import { colors, fonts, radii, spacing } from "@/theme";

const introPoints = [
  "Import a PDF, an EPUB, or an audiobook. Dialogos keeps it on this phone.",
  "Read the original document or listen to it in a cloned voice.",
  "Ask about any part of it, by voice or in writing.",
];

function documentMeta(document: StoredDocument) {
  const parts: string[] = [];

  if (document.pageCount !== null) {
    parts.push(
      `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`,
    );
  }

  if (document.wordCount !== null) {
    parts.push(`${document.wordCount} words`);
  }

  if (document.ocrPageCount) {
    parts.push(
      `OCR on ${document.ocrPageCount} ${
        document.ocrPageCount === 1 ? "page" : "pages"
      }`,
    );
  }

  if (document.kind === "audiobook" && document.chapters) {
    parts.push(
      `${document.chapters.length} ${
        document.chapters.length === 1 ? "chapter" : "chapters"
      }`,
    );
  }

  if (
    document.audioParagraphCount !== null &&
    document.audioParagraphsReady !== null &&
    document.audioParagraphCount > 0
  ) {
    parts.push(
      `Audio ${document.audioParagraphsReady} of ${document.audioParagraphCount}`,
    );
  }

  if (parts.length === 0) {
    return document.fileName;
  }

  return parts.join(" · ");
}

function greeting() {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 18) {
    return "Good afternoon";
  }

  return "Good evening";
}

export default function LibraryScreen() {
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferences();
  const {
    documents,
    activeJob,
    activeAudioJob,
    isImporting,
    storageSizes,
    totalStorageBytes,
    importDocument,
    retryDocument,
    prepareDocumentAudio,
    stopAudioPreparation,
    deleteDocument,
    openDocument,
  } = useDocuments();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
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
          onPress={() => updatePreferences({ hasSeenIntro: true })}
        />
        <Text style={styles.note}>
          Dialogos does not require an account or a sign-in.
        </Text>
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
  const freeBytes = availableStorageBytes();
  const audioEstimate = activeAudioJob
    ? audioTimeEstimate(activeAudioJob, now)
    : null;

  async function handleImport() {
    setError(null);

    try {
      await importDocument();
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
      return;
    }

    void openDocument(document.id);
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

  function confirmDelete(document: StoredDocument) {
    Alert.alert(
      "Delete document?",
      `This removes ${document.title} and all of its local data from this phone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteDocument(document.id)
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
      ],
    );
  }

  return (
    <Screen title="Library" hideHeader>
      <View style={styles.topline}>
        <Text style={styles.eyebrow}>{greeting()}</Text>
        <View style={styles.topright}>
          <Text style={styles.docsCount}>
            {documents.length} {documents.length === 1 ? "DOC" : "DOCS"}
          </Text>
          <Pressable
            accessibilityLabel="Import document"
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleImport()}
            style={({ pressed }) => [
              styles.importButton,
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
          >
            <Ionicons
              color={colors.ink}
              name={isImporting ? "hourglass-outline" : "add"}
              size={18}
            />
          </Pressable>
        </View>
      </View>

      <Text style={styles.hero}>Your library,</Text>
      <Text style={[styles.hero, styles.heroSecond]}>
        {documents.length > 0 ? "read aloud." : "ready to listen."}
      </Text>
      <Text style={styles.lead}>
        Import a document, read the original, or listen in a cloned voice.
        Everything stays on this phone.
      </Text>

      {documents.length > 0 ? (
        <View style={styles.search}>
          <SearchField
            onChangeText={setQuery}
            placeholder="Search documents by title"
            value={query}
          />
        </View>
      ) : null}

      {error ? (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      ) : null}

      {activeJob ? (
        <View style={styles.activeCard}>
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
          <View style={styles.actions}>
            <ActionButton
              label="Open Preparation"
              onPress={() => router.push("/preparation")}
            />
          </View>
        </View>
      ) : null}

      {activeAudioJob ? (
        <View style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>
            {activeAudioJob.stage === "audio"
              ? "Preparing audio"
              : "Matching words"}
          </Text>
          <Text style={styles.activeTitle}>{activeAudioJob.title}</Text>
          <Text style={styles.progressMessage}>{activeAudioJob.message}</Text>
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
          <View style={styles.actions}>
            <ActionButton
              label="Open Preparation"
              onPress={() => router.push("/preparation")}
            />
            <ActionButton
              label="Stop"
              variant="danger"
              onPress={stopAudioPreparation}
            />
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionLabel label="Recent documents" />
      </View>

      {documents.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No documents yet</Text>
          <Text style={styles.emptyText}>
            Tap the plus button to import a PDF, an EPUB, or an audiobook.
          </Text>
        </View>
      ) : null}

      {documents.length > 0 && visibleDocuments.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No matching documents</Text>
          <Text style={styles.emptyText}>
            Try a different title in the search field.
          </Text>
        </View>
      ) : null}

      {visibleDocuments.map((document) => {
        const readable = isDocumentReadable(document.status);
        const readyToPrepare = document.status === "markdown_ready";
        const needsResume = document.status === "audio_failed";
        const canMatchWords = document.status === "audio_ready";
        const matchingFailed = document.status === "timestamps_failed";
        const failed = document.status === "extraction_failed";
        const extracting = document.status === "extracting";
        const preparing =
          document.status === "preparing_audio" ||
          document.status === "preparing_timestamps";

        return (
          <View key={document.id} style={styles.documentCard}>
            <View style={styles.documentMain}>
              <View style={styles.cover}>
                <Text style={styles.coverType}>
                  {document.kind === "pdf"
                    ? "PDF"
                    : document.kind === "epub"
                      ? "EPUB"
                      : "M4B"}
                </Text>
                <View style={styles.coverRule} />
                <Text numberOfLines={3} style={styles.coverTitle}>
                  {document.title}
                </Text>
              </View>
              <View style={styles.documentInfo}>
                <Text numberOfLines={2} style={styles.documentTitle}>
                  {document.title}
                </Text>
                <Text style={styles.documentMeta}>
                  {documentMeta(document)}
                </Text>
                <Text style={styles.documentMeta}>
                  {formatBytes(storageSizes[document.id] ?? 0)} on this phone
                </Text>
                <DocumentStatusBadge status={document.status} />
              </View>
            </View>

            {(failed || needsResume || matchingFailed) &&
            document.errorMessage ? (
              <Text style={styles.documentError}>{document.errorMessage}</Text>
            ) : null}

            {extracting || preparing ? (
              <Text style={styles.documentNote}>
                Preparation is in progress. Open Preparation to see the stage.
              </Text>
            ) : null}

            {!extracting ? (
              <View style={styles.actions}>
                {readable ? (
                  <ActionButton
                    label="Open"
                    onPress={() => handleOpen(document)}
                  />
                ) : null}
                {readyToPrepare ? (
                  <ActionButton
                    label="Prepare audio"
                    disabled={busy}
                    onPress={() => void handlePrepareAudio(document.id)}
                  />
                ) : null}
                {needsResume ? (
                  <ActionButton
                    label="Resume audio"
                    disabled={busy}
                    onPress={() => void handlePrepareAudio(document.id)}
                  />
                ) : null}
                {canMatchWords ? (
                  <ActionButton
                    label="Match words"
                    disabled={busy}
                    onPress={() => void handlePrepareAudio(document.id)}
                  />
                ) : null}
                {matchingFailed ? (
                  <ActionButton
                    label="Resume matching"
                    disabled={busy}
                    onPress={() => void handlePrepareAudio(document.id)}
                  />
                ) : null}
                {failed ? (
                  <ActionButton
                    label="Retry"
                    disabled={busy}
                    onPress={() => void handleRetry(document.id)}
                  />
                ) : null}
                {activeAudioJob?.documentId === document.id ? null : (
                  <ActionButton
                    label="Delete"
                    variant="danger"
                    onPress={() => confirmDelete(document)}
                  />
                )}
              </View>
            ) : null}
          </View>
        );
      })}

      <View style={styles.footer}>
        <Text style={styles.footerLabel}>On this device</Text>
        <Text style={styles.footerValue}>
          {formatDocumentCount(documents.length)} ·{" "}
          {formatBytes(totalStorageBytes)} used
          {freeBytes > 0 ? ` · ${formatBytes(freeBytes)} free` : ""}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm2,
  },
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  topright: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm2,
  },
  docsCount: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.faint,
  },
  importButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.4,
  },
  hero: {
    fontFamily: fonts.displayLight,
    fontSize: 42,
    lineHeight: 43,
    letterSpacing: -1.26,
    color: colors.ink,
  },
  heroSecond: {
    color: colors.muted,
  },
  lead: {
    marginTop: spacing.sm2,
    maxWidth: 340,
    fontFamily: fonts.ui,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
  },
  search: {
    marginTop: spacing.md,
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
    fontFamily: fonts.monoMedium,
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
    fontFamily: fonts.mono,
    fontSize: 10.5,
    color: colors.muted,
  },
  progressPercent: {
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    color: colors.accent,
  },
  actions: {
    marginTop: spacing.xs,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  section: {
    marginTop: spacing.lg,
  },
  emptyCard: {
    marginTop: spacing.sm,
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
  documentCard: {
    marginTop: spacing.sm2,
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  documentMain: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm2,
  },
  cover: {
    width: 42,
    height: 54,
    borderRadius: 5,
    overflow: "hidden",
    justifyContent: "space-between",
    backgroundColor: colors.accent,
    padding: 6,
  },
  coverType: {
    fontFamily: fonts.monoMedium,
    fontSize: 6.5,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.accentInk,
  },
  coverRule: {
    height: 1,
    backgroundColor: colors.accentInk,
    opacity: 0.35,
  },
  coverTitle: {
    fontFamily: fonts.displayMedium,
    fontSize: 7.5,
    lineHeight: 8,
    color: colors.accentInk,
  },
  documentInfo: {
    flex: 1,
    gap: 3,
  },
  documentTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 22,
    color: colors.ink,
  },
  documentMeta: {
    fontFamily: fonts.mono,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.faint,
  },
  documentError: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.danger,
  },
  documentNote: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },
  footer: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    gap: spacing.xs,
  },
  footerLabel: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.faint,
  },
  footerValue: {
    fontFamily: fonts.ui,
    fontSize: 12.5,
    color: colors.muted,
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
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    color: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  pointText: {
    flex: 1,
    fontFamily: fonts.ui,
    fontSize: 15,
    lineHeight: 23,
    color: colors.ink,
  },
  note: {
    textAlign: "center",
    fontFamily: fonts.ui,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
  },
});
