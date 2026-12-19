import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { AppMenu, type AppMenuItem } from "@/components/AppMenu";
import { DocRow } from "@/components/DocRow";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MoreIcon, PlusIcon, SettingsIcon } from "@/components/icons";
import { PlayButton } from "@/components/PlayButton";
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
import type { DocumentKind, StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { useNow } from "@/hooks/useNow";
import { audioTimeEstimate } from "@/preparation/types";
import { colors, fonts, radii, spacing } from "@/theme";

const HERO_LINES = ["read aloud.", "in your voice.", "word by word."];

const introPoints = [
  "Import a PDF, an EPUB, or an audiobook. Dialogos keeps it on this phone.",
  "Read the original document or listen to it in a cloned voice.",
  "Ask about any part of it, by voice or in writing.",
];

function kindLabel(kind: DocumentKind) {
  if (kind === "epub") {
    return "EPUB";
  }

  if (kind === "html") {
    return "HTML";
  }

  if (kind === "text") {
    return "TXT";
  }

  if (kind === "audiobook") {
    return "M4B";
  }

  return "PDF";
}

function documentMeta(document: StoredDocument) {
  const parts: string[] = [kindLabel(document.kind)];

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

  if (parts.length === 1) {
    parts.push(document.fileName);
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
  const [menuDocument, setMenuDocument] = useState<StoredDocument | null>(null);
  const [confirmDocument, setConfirmDocument] = useState<StoredDocument | null>(
    null,
  );
  const now = useNow(Boolean(activeAudioJob));
  const [rotatorIndex, setRotatorIndex] = useState(0);
  const [rotatorOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(rotatorOpacity, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }).start(() => {
        setRotatorIndex((current) => (current + 1) % HERO_LINES.length);
        Animated.timing(rotatorOpacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }).start();
      });
    }, 4800);

    return () => clearInterval(timer);
  }, [rotatorOpacity]);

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
  const continueDocument = documents.find(
    (document) =>
      document.status === "narration_ready" ||
      document.status === "audio_ready",
  );
  const continueTotal = continueDocument?.audioParagraphCount ?? 0;
  const continueReady = continueDocument?.audioParagraphsReady ?? 0;
  const continuePercent =
    continueTotal > 0 ? Math.round((continueReady / continueTotal) * 100) : 0;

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

  function documentTrail(document: StoredDocument) {
    const total = document.audioParagraphCount ?? 0;
    const ready = document.audioParagraphsReady ?? 0;

    if (total > 0 && document.status !== "extracting") {
      const percent = Math.round((ready / total) * 100);

      return (
        <View style={styles.trailProgress}>
          <ProgressBar percent={percent} />
          <Text style={styles.trailPercent}>{percent}%</Text>
        </View>
      );
    }

    return <DocumentStatusBadge status={document.status} />;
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
        <Text style={styles.eyebrow}>{greeting()}</Text>
        <View style={styles.topright}>
          <Text style={styles.docsCount}>
            {documents.length} {documents.length === 1 ? "DOC" : "DOCS"}
          </Text>
          <Pressable
            accessibilityLabel="Settings"
            accessibilityRole="button"
            onPress={() => router.push("/settings")}
            style={({ pressed }) => [
              styles.importButton,
              pressed && styles.pressed,
            ]}
          >
            <SettingsIcon color={colors.ink} size={15} />
          </Pressable>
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
            <PlusIcon color={colors.ink} />
          </Pressable>
        </View>
      </View>

      <Text style={styles.hero}>Your library,</Text>
      <Animated.Text
        style={[styles.hero, styles.heroRotator, { opacity: rotatorOpacity }]}
      >
        {HERO_LINES[rotatorIndex]}
      </Animated.Text>
      <Text style={styles.lead}>
        Every document becomes an audiobook, narrated in a voice cloned from
        you.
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

      {continueDocument ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/player")}
          style={({ pressed }) => [styles.feature, pressed && styles.pressed]}
        >
          <View style={styles.featureHead}>
            <Text style={styles.featureEyebrow}>Continue listening</Text>
            <Text style={styles.featureRight}>
              {Math.max(0, continueTotal - continueReady)} paragraphs left
            </Text>
          </View>
          <View style={styles.featureMain}>
            <View style={styles.featureCover}>
              <Text style={styles.featureCoverTop}>
                {kindLabel(continueDocument.kind)}
              </Text>
              <Text numberOfLines={2} style={styles.featureCoverTitle}>
                {continueDocument.title}
              </Text>
            </View>
            <View style={styles.featureInfo}>
              <Text numberOfLines={2} style={styles.featureTitle}>
                {continueDocument.title}
              </Text>
              <Text numberOfLines={1} style={styles.featureAuthor}>
                {continueDocument.fileName}
              </Text>
              <View style={styles.featureProgress}>
                <ProgressBar percent={continuePercent} />
                <View style={styles.featureMetaRow}>
                  <Text style={styles.featureMeta}>
                    {continueReady} of {continueTotal} paragraphs
                  </Text>
                  <Text style={styles.featureMeta}>{continuePercent}%</Text>
                </View>
              </View>
            </View>
            <PlayButton onPress={() => router.push("/player")} />
          </View>
        </Pressable>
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
        const extracting = document.status === "extracting";

        return (
          <View key={document.id}>
            <DocRow
              meta={`${documentMeta(document)} · ${formatBytes(
                storageSizes[document.id] ?? 0,
              )}`}
              onLongPress={() => setMenuDocument(document)}
              onPress={() => handleOpen(document)}
              title={document.title}
              trail={
                <>
                  {documentTrail(document)}
                  <Pressable
                    accessibilityLabel={`Actions for ${document.title}`}
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => setMenuDocument(document)}
                  >
                    <MoreIcon color={colors.faint} />
                  </Pressable>
                </>
              }
            />
            {document.errorMessage &&
            (document.status === "extraction_failed" ||
              document.status === "audio_failed" ||
              document.status === "timestamps_failed") ? (
              <Text style={styles.rowError}>{document.errorMessage}</Text>
            ) : null}
            {extracting ? (
              <Text style={styles.rowNote}>
                Extraction is in progress. Open Preparation to see the stage.
              </Text>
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
    gap: 10,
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
  heroRotator: {
    color: colors.muted,
  },
  lead: {
    marginTop: spacing.sm2,
    maxWidth: 320,
    fontFamily: fonts.ui,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.muted,
  },
  search: {
    marginTop: spacing.md,
  },
  feature: {
    marginTop: 18,
    borderRadius: radii.lg,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    paddingBottom: 18,
    overflow: "hidden",
  },
  featureHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featureEyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: colors.accent,
  },
  featureRight: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: colors.faint,
  },
  featureMain: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  featureCover: {
    width: 70,
    height: 92,
    borderRadius: 5,
    justifyContent: "space-between",
    backgroundColor: colors.accent,
    paddingTop: 9,
    paddingHorizontal: 8,
    paddingBottom: 8,
    overflow: "hidden",
  },
  featureCoverTop: {
    fontFamily: fonts.mono,
    fontSize: 6.5,
    letterSpacing: 0.85,
    textTransform: "uppercase",
    color: colors.accentInk,
    opacity: 0.72,
  },
  featureCoverTitle: {
    fontFamily: fonts.displayMedium,
    fontSize: 10.5,
    lineHeight: 11,
    color: colors.accentInk,
  },
  featureInfo: {
    flex: 1,
    minWidth: 0,
  },
  featureTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: colors.ink,
  },
  featureAuthor: {
    marginTop: 6,
    fontFamily: fonts.ui,
    fontSize: 12,
    color: colors.muted,
  },
  featureProgress: {
    marginTop: 14,
    gap: 7,
  },
  featureMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  featureMeta: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.faint,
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
    marginTop: spacing.md2,
    marginBottom: 2,
  },
  emptyCard: {
    marginTop: spacing.md,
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
  trailProgress: {
    width: 64,
    gap: 4,
  },
  trailPercent: {
    fontFamily: fonts.mono,
    fontSize: 9,
    textAlign: "right",
    color: colors.faint,
  },
  rowError: {
    marginTop: -6,
    marginBottom: spacing.sm,
    fontFamily: fonts.ui,
    fontSize: 12,
    lineHeight: 18,
    color: colors.danger,
  },
  rowNote: {
    marginTop: -6,
    marginBottom: spacing.sm,
    fontFamily: fonts.ui,
    fontSize: 12,
    lineHeight: 18,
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
