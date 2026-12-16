import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";

import { Card } from "@/components/Card";
import { MarkdownView } from "@/components/MarkdownView";
import { Screen } from "@/components/Screen";
import { useDocuments } from "@/context/DocumentsContext";
import { readMarkdown } from "@/documents/files";
import type { StoredDocument } from "@/documents/types";
import { colors, spacing } from "@/theme";

type LoadedMarkdown = {
  documentId: string;
  markdown: string | null;
  error: string | null;
};

function readerSubtitle(document: StoredDocument) {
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

  return parts.length > 0
    ? parts.join(", ")
    : "Rendered Markdown from this phone.";
}

export default function ReaderScreen() {
  const params = useLocalSearchParams<{
    documentId?: string | string[];
  }>();
  const rawDocumentId = params.documentId;
  const documentId = Array.isArray(rawDocumentId)
    ? rawDocumentId[0]
    : rawDocumentId;
  const { documents } = useDocuments();
  const document = documentId
    ? documents.find((item) => item.id === documentId)
    : undefined;
  const readyToRead = document?.status === "markdown_ready";
  const [loaded, setLoaded] = useState<LoadedMarkdown | null>(null);

  useEffect(() => {
    let active = true;

    if (!documentId || !readyToRead) {
      return () => {
        active = false;
      };
    }

    readMarkdown(documentId)
      .then((text) => {
        if (active) {
          setLoaded({ documentId, markdown: text, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoaded({
            documentId,
            markdown: null,
            error:
              error instanceof Error && error.message
                ? error.message
                : "Dialogos could not open the Markdown file.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, readyToRead]);

  const currentLoaded = loaded?.documentId === documentId ? loaded : null;
  const loading = Boolean(readyToRead && documentId && !currentLoaded);
  const markdown = currentLoaded?.markdown ?? null;
  const loadError = currentLoaded?.error ?? null;
  const title = document?.title ?? "Reader";
  const subtitle = document
    ? readerSubtitle(document)
    : "Read the document and follow the highlighted word.";

  return (
    <Screen title={title} subtitle={subtitle}>
      {!documentId ? (
        <Card>
          <Text style={styles.cardTitle}>No document open</Text>
          <Text style={styles.cardText}>
            Open a document from the Library to read its Markdown.
          </Text>
          <Link href="/" style={styles.link}>
            Go to Library
          </Link>
        </Card>
      ) : null}

      {documentId && !document ? (
        <Card>
          <Text style={styles.cardTitle}>Document not found</Text>
          <Text style={styles.cardText}>
            This document is no longer in the Library. It may have been
            deleted.
          </Text>
          <Link href="/" style={styles.link}>
            Go to Library
          </Link>
        </Card>
      ) : null}

      {document?.status === "extracting" ? (
        <Card>
          <Text style={styles.cardTitle}>Extraction in progress</Text>
          <Text style={styles.cardText}>
            This document is still being extracted. Open Preparation to see
            the current stage.
          </Text>
          <Link href="/preparation" style={styles.link}>
            Go to Preparation
          </Link>
        </Card>
      ) : null}

      {document?.status === "extraction_failed" ? (
        <Card>
          <Text style={styles.cardTitle}>Extraction failed</Text>
          <Text style={styles.cardText}>
            {document.errorMessage ??
              "Dialogos could not finish this document. Retry extraction from the Library or Preparation."}
          </Text>
          <Link href="/preparation" style={styles.link}>
            Go to Preparation
          </Link>
        </Card>
      ) : null}

      {readyToRead && loading ? (
        <Card style={styles.loadingCard}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading Markdown</Text>
        </Card>
      ) : null}

      {readyToRead && !loading && loadError ? (
        <Card>
          <Text style={styles.cardTitle}>Could not open document</Text>
          <Text style={styles.cardText}>{loadError}</Text>
          <Link href="/" style={styles.link}>
            Go to Library
          </Link>
        </Card>
      ) : null}

      {readyToRead && !loading && !loadError && markdown ? (
        <Card style={styles.readerCard}>
          <MarkdownView markdown={markdown} />
        </Card>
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
  link: {
    marginTop: spacing.md,
    fontSize: 15,
    fontWeight: "700",
    color: colors.accent,
    textDecorationLine: "underline",
  },
  loadingCard: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: 14,
    color: colors.muted,
  },
  readerCard: {
    padding: spacing.lg,
  },
});
