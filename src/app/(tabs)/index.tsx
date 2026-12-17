import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { Card } from "@/components/Card";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { useDocuments } from "@/context/DocumentsContext";
import { usePreferences } from "@/context/PreferencesContext";
import {
  formatBytes,
  formatDocumentCount,
  formatDuration,
} from "@/documents/format";
import { availableStorageBytes } from "@/documents/files";
import type { StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { useNow } from "@/hooks/useNow";
import { audioTimeEstimate } from "@/preparation/types";
import { colors, radii, spacing } from "@/theme";

const introPoints = [
  "Import a PDF. Dialogos keeps it on this phone for reading.",
  "Listen to a cloned voice narrate the document with word highlighting.",
  "Ask questions about any part of the document, then return to the exact word.",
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

  return parts.join(", ");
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
    importPdf,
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
        subtitle="Turn PDF documents into narrated reading with a cloned voice."
      >
        <Card style={styles.introCard}>
          {introPoints.map((point, index) => (
            <View key={point} style={styles.pointRow}>
              <Text style={styles.pointNumber}>{index + 1}</Text>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
        </Card>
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
      await importPdf();
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "Dialogos could not import the PDF. Try again.",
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
    <Screen
      title="Library"
      subtitle="Your imported documents stay on this phone."
    >
      <PrimaryButton
        label={
          isImporting
            ? "Choosing PDF..."
            : activeJob
              ? "Extraction in progress"
              : activeAudioJob
                ? "Audio preparation running"
                : "Import PDF"
        }
        disabled={busy}
        onPress={() => void handleImport()}
      />
      <Text style={styles.importNote}>
        PDF files stay on this phone. The extraction tools load from the
        internet.
      </Text>

      {activeJob ? (
        <Card style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>EXTRACTING DOCUMENT</Text>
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
        </Card>
      ) : null}

      {activeAudioJob ? (
        <Card style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>PREPARING AUDIO</Text>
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
        </Card>
      ) : null}

      {error ? (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      ) : null}

      <Card style={styles.storageCard}>
        <View style={styles.storageRow}>
          <Text style={styles.storageLabel}>Total storage used</Text>
          <Text style={styles.storageValue}>
            {formatBytes(totalStorageBytes)}
          </Text>
        </View>
        <Text style={styles.storageNote}>
          {formatDocumentCount(documents.length)} in the library
        </Text>
        {freeBytes > 0 ? (
          <Text style={styles.storageNote}>
            {formatBytes(freeBytes)} free on this phone
          </Text>
        ) : null}
      </Card>

      {documents.length > 0 ? (
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder="Search by title"
          placeholderTextColor={colors.muted}
          selectionColor={colors.accent}
          style={styles.searchInput}
          value={query}
        />
      ) : null}

      {documents.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No documents yet</Text>
          <Text style={styles.cardText}>
            Import a PDF to read it here. Dialogos supports text PDFs and
            scanned PDFs.
          </Text>
        </Card>
      ) : null}

      {documents.length > 0 && visibleDocuments.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No matching documents</Text>
          <Text style={styles.cardText}>
            Try a different title in the search field.
          </Text>
        </Card>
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
          <Card key={document.id} style={styles.documentCard}>
            <View style={styles.documentHeader}>
              <Text style={styles.documentTitle}>{document.title}</Text>
              <DocumentStatusBadge status={document.status} />
            </View>
            <Text style={styles.documentMeta}>{documentMeta(document)}</Text>
            <Text style={styles.documentStorage}>
              Storage {formatBytes(storageSizes[document.id] ?? 0)}
            </Text>

            {(failed || needsResume || matchingFailed) &&
            document.errorMessage ? (
              <Text style={styles.documentError}>{document.errorMessage}</Text>
            ) : null}

            {extracting ? (
              <Text style={styles.documentNote}>
                Extraction is in progress. Open Preparation to see the stage
                details.
              </Text>
            ) : null}

            {preparing ? (
              <Text style={styles.documentNote}>
                Preparation is in progress. Open Preparation to see the
                progress.
              </Text>
            ) : null}

            {!extracting ? (
              <View style={styles.actions}>
                {readable ? (
                  <ActionButton
                    label="Open"
                    variant="primary"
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
                    variant="primary"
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
          </Card>
        );
      })}

      {documents.length > 0 ? (
        <Text style={styles.note}>
          Dialogos keeps the PDF and its extracted text on this phone. Audio
          preparation sends paragraph text to your laptop TTS server.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 14,
    fontWeight: "700",
    color: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  pointText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  note: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  importNote: {
    marginTop: -spacing.xs,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  cardText: {
    marginTop: spacing.sm,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
  },
  activeCard: {
    gap: spacing.sm,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: colors.accent,
  },
  activeTitle: {
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "700",
    color: colors.text,
  },
  progressMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
  },
  progressFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  progressDetail: {
    flex: 1,
    fontSize: 13,
    color: colors.muted,
  },
  progressPercent: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.accent,
  },
  storageCard: {
    backgroundColor: colors.surfaceMuted,
  },
  storageRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  storageLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  storageValue: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.accent,
  },
  storageNote: {
    marginTop: spacing.xs,
    fontSize: 13,
    color: colors.muted,
  },
  searchInput: {
    borderRadius: radii.pill,
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  documentCard: {
    gap: spacing.sm,
  },
  documentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  documentTitle: {
    flex: 1,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "700",
    color: colors.text,
    fontFamily: "serif",
  },
  documentMeta: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  documentStorage: {
    fontSize: 13,
    color: colors.muted,
  },
  documentError: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.danger,
  },
  documentNote: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  actions: {
    marginTop: spacing.xs,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
