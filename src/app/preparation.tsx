import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { Card } from "@/components/Card";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { ErrorBanner } from "@/components/ErrorBanner";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { useDocuments } from "@/context/DocumentsContext";
import { formatDuration } from "@/documents/format";
import type { StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { useNow } from "@/hooks/useNow";
import { audioTimeEstimate } from "@/preparation/types";
import { colors, fonts, spacing } from "@/theme";

const waitingStages = [
  "Document processing and text",
  "Paragraph audio generation",
  "Word timestamp processing",
];

function readyMeta(document: StoredDocument) {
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

  return parts.join(", ");
}

export default function PreparationScreen() {
  const router = useRouter();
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

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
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

  return (
    <Screen
      title="Preparation"
      subtitle="Dialogos prepares the full document before narration starts."
      onBack={goBack}
    >
      {error ? (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      ) : null}

      {activeJob ? (
        <Card style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>EXTRACTION IN PROGRESS</Text>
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

          <View style={styles.stageList}>
            <View style={styles.stageRow}>
              <View style={[styles.dot, styles.dotActive]} />
              <Text style={styles.stageText}>Document processing and text</Text>
              <Text style={styles.stageStatusActive}>{activeJob.percent}%</Text>
            </View>
            <View style={styles.stageRow}>
              <View style={styles.dot} />
              <Text style={styles.stageText}>Paragraph audio generation</Text>
              <Text style={styles.stageStatus}>Not started</Text>
            </View>
            <View style={styles.stageRow}>
              <View style={styles.dot} />
              <Text style={styles.stageText}>Word timestamp processing</Text>
              <Text style={styles.stageStatus}>Not started</Text>
            </View>
          </View>

          <Text style={styles.overallStatus}>
            Overall status, extraction is {activeJob.percent}% complete.
          </Text>
        </Card>
      ) : null}

      {activeAudioJob ? (
        <Card style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>AUDIO PREPARATION IN PROGRESS</Text>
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

          <View style={styles.stageList}>
            <View style={styles.stageRow}>
              <View style={[styles.dot, styles.dotActive]} />
              <Text style={styles.stageText}>Document processing and text</Text>
              <Text style={styles.stageStatusActive}>Complete</Text>
            </View>
            <View style={styles.stageRow}>
              <View
                style={[
                  styles.dot,
                  activeAudioJob.audioReady >= activeAudioJob.totalParagraphs
                    ? styles.dotActive
                    : null,
                ]}
              />
              <Text style={styles.stageText}>Paragraph audio generation</Text>
              <Text
                style={
                  activeAudioJob.audioReady >= activeAudioJob.totalParagraphs
                    ? styles.stageStatusActive
                    : styles.stageStatus
                }
              >
                {activeAudioJob.audioReady} of {activeAudioJob.totalParagraphs}
              </Text>
            </View>
            <View style={styles.stageRow}>
              <View
                style={[
                  styles.dot,
                  activeAudioJob.stage === "timestamps"
                    ? styles.dotActive
                    : null,
                ]}
              />
              <Text style={styles.stageText}>Word timestamp processing</Text>
              <Text
                style={
                  activeAudioJob.stage === "timestamps"
                    ? styles.stageStatusActive
                    : styles.stageStatus
                }
              >
                {activeAudioJob.timestampsReady} of{" "}
                {activeAudioJob.totalParagraphs}
              </Text>
            </View>
          </View>

          <View style={styles.actions}>
            <ActionButton
              label="Stop preparation"
              variant="danger"
              onPress={stopAudioPreparation}
            />
          </View>
        </Card>
      ) : null}

      {!activeJob && !activeAudioJob && documents.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>Nothing in preparation</Text>
          <Text style={styles.cardText}>
            Import a PDF from the Library to start text extraction. Audio
            generation and word timestamps arrive in later batches.
          </Text>
          <View style={styles.stageList}>
            {waitingStages.map((stage) => (
              <View key={stage} style={styles.stageRow}>
                <View style={styles.dot} />
                <Text style={styles.stageText}>{stage}</Text>
                <Text style={styles.stageStatus}>Waiting</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {!activeJob && !activeAudioJob && documents.length > 0 ? (
        <Card style={styles.summaryCard}>
          <Text style={styles.cardTitle}>No extraction in progress</Text>
          <Text style={styles.cardText}>
            {textReadyDocuments.length === 1
              ? "1 document is ready for audio preparation."
              : `${textReadyDocuments.length} documents are ready for audio preparation.`}
            {audioReadyDocuments.length > 0
              ? ` ${audioReadyDocuments.length} ${
                  audioReadyDocuments.length === 1
                    ? "document has audio"
                    : "documents have audio"
                }.`
              : ""}
            {narrationReadyDocuments.length > 0
              ? ` ${narrationReadyDocuments.length} ${
                  narrationReadyDocuments.length === 1
                    ? "document is ready to listen"
                    : "documents are ready to listen"
                }.`
              : ""}
            {failedDocuments.length > 0
              ? ` ${failedDocuments.length} ${
                  failedDocuments.length === 1
                    ? "document needs"
                    : "documents need"
                } retry.`
              : ""}
          </Text>
        </Card>
      ) : null}

      {failedDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Needs retry</Text>
          {failedDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentError}>
                {document.errorMessage ??
                  "Extraction failed. The PDF is kept on this phone for a retry."}
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Retry extraction"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handleRetry(document.id)}
                />
              </View>
            </Card>
          ))}
          <Text style={styles.helperText}>
            Delete a failed document from the Library if you do not want to
            retry.
          </Text>
        </View>
      ) : null}

      {audioFailedDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Audio needs resume</Text>
          {audioFailedDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentError}>
                {document.errorMessage ??
                  "Audio preparation stopped. Saved paragraphs are kept."}
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Resume audio"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handlePrepareAudio(document.id)}
                />
                <ActionButton
                  label="Read"
                  onPress={() => handleOpen(document)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {audioReadyDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Audio ready</Text>
          {audioReadyDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentMeta}>{readyMeta(document)}</Text>
              <Text style={styles.documentNote}>
                Audio is ready. Match words with Deepgram to finish narration.
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Match words"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handlePrepareAudio(document.id)}
                />
                <ActionButton
                  label="Read"
                  onPress={() => handleOpen(document)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {timestampFailedDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Timestamps need resume</Text>
          {timestampFailedDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentError}>
                {document.errorMessage ??
                  "Word matching stopped. Saved timestamps are kept."}
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Resume matching"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handlePrepareAudio(document.id)}
                />
                <ActionButton
                  label="Read"
                  onPress={() => handleOpen(document)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {narrationReadyDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Narration ready</Text>
          {narrationReadyDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentMeta}>{readyMeta(document)}</Text>
              <Text style={styles.documentNote}>
                Open the Player tab to listen with word highlighting.
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Read"
                  variant="primary"
                  onPress={() => handleOpen(document)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {textReadyDocuments.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Text ready</Text>
          {textReadyDocuments.map((document) => (
            <Card key={document.id} style={styles.documentCard}>
              <View style={styles.documentHeader}>
                <Text style={styles.documentTitle}>{document.title}</Text>
                <DocumentStatusBadge status={document.status} />
              </View>
              <Text style={styles.documentMeta}>{readyMeta(document)}</Text>
              <Text style={styles.documentNote}>
                Audio generation and word timestamps are not prepared yet.
              </Text>
              <View style={styles.actions}>
                <ActionButton
                  label="Prepare audio"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handlePrepareAudio(document.id)}
                />
                <ActionButton
                  label="Read"
                  onPress={() => handleOpen(document)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: colors.accent,
  },
  activeTitle: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: "700",
    color: colors.text,
    fontFamily: fonts.display,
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
  stageList: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  stageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    backgroundColor: colors.accent,
  },
  stageText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  stageStatus: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  stageStatusActive: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent,
  },
  overallStatus: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  summaryCard: {
    backgroundColor: colors.surfaceMuted,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    marginTop: spacing.xs,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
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
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "700",
    color: colors.text,
    fontFamily: fonts.display,
  },
  documentMeta: {
    fontSize: 14,
    lineHeight: 21,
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
  helperText: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
});
