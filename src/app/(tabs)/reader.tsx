import { Link, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { useDocuments } from "@/context/DocumentsContext";
import { readSourcePdfBase64 } from "@/documents/files";
import type { StoredDocument } from "@/documents/types";
import { isDocumentReadable } from "@/documents/types";
import { PdfViewer } from "@/pdf/PdfViewer";
import { colors, spacing } from "@/theme";

type LoadedPdf = {
  documentId: string;
  base64: string | null;
  error: string | null;
};

function readerSubtitle(document: StoredDocument) {
  const parts: string[] = [];

  if (document.pageCount !== null) {
    parts.push(
      `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`,
    );
  }

  if (document.ocrPageCount) {
    parts.push(
      `OCR on ${document.ocrPageCount} ${
        document.ocrPageCount === 1 ? "page" : "pages"
      }`,
    );
  }

  return parts.length > 0 ? parts.join(", ") : "Original PDF from this phone.";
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
  const readyToRead = document ? isDocumentReadable(document.status) : false;
  const [loaded, setLoaded] = useState<LoadedPdf | null>(null);

  useEffect(() => {
    let active = true;

    if (!documentId || !readyToRead) {
      return () => {
        active = false;
      };
    }

    readSourcePdfBase64(documentId)
      .then((base64) => {
        if (active) {
          setLoaded({ documentId, base64, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoaded({
            documentId,
            base64: null,
            error:
              error instanceof Error && error.message
                ? error.message
                : "Dialogos could not open the saved PDF.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [documentId, readyToRead]);

  const currentLoaded = loaded?.documentId === documentId ? loaded : null;
  const loading = Boolean(readyToRead && documentId && !currentLoaded);
  const base64 = currentLoaded?.base64 ?? null;
  const loadError = currentLoaded?.error ?? null;
  const title = document?.title ?? "Reader";
  const subtitle = document
    ? readerSubtitle(document)
    : "Read the original PDF and follow the narrated highlight.";

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.brand}>DIALOGOS</Text>
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {readyToRead && !loading && !loadError && base64 ? (
        <PdfViewer base64={base64} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.messageContent}
          showsVerticalScrollIndicator={false}
        >
          {!documentId ? (
            <Card>
              <Text style={styles.cardTitle}>No document open</Text>
              <Text style={styles.cardText}>
                Open a document from the Library to read its PDF.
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
                This document is still being processed. Open Preparation to see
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
              <Text style={styles.loadingText}>Loading PDF</Text>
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
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  brand: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.4,
    color: colors.accent,
  },
  title: {
    marginTop: spacing.xs,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    color: colors.text,
    fontFamily: "serif",
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  messageContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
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
});
