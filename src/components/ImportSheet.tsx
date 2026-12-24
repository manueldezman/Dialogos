import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { CloseIcon } from "@/components/icons";
import type { PickedDocument } from "@/context/DocumentsContext";
import { documentTypeLabel } from "@/documents/kinds";
import type { DocumentKind } from "@/documents/types";
import { formatBytes } from "@/documents/format";
import {
  fonts,
  spacing,
  darkColors,
  lightColors,
  type ThemeColors,
} from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type ImportSheetProps = {
  picked: PickedDocument;
  kind: DocumentKind;
  allowedKinds: DocumentKind[];
  onChangeKind: (kind: DocumentKind) => void;
  onCancel: () => void;
  onConfirm: () => void;
  importing: boolean;
};

const TAB_LABELS: Record<DocumentKind, string> = {
  pdf: "PDF",
  epub: "EPUB",
  html: "HTML",
  text: "TXT",
  audiobook: "Audio",
};

const KIND_LETTERS: Record<DocumentKind, string> = {
  pdf: "P",
  epub: "E",
  html: "H",
  text: "T",
  audiobook: "A",
};

const IMPORT_POINTS: Record<DocumentKind, { title: string; sub: string }[]> = {
  epub: [
    {
      title: "Chapters from the book's contents",
      sub: "Chapter names and order come from the EPUB.",
    },
    {
      title: "Reading order and styling kept",
      sub: "Spine order, original fonts, and images are preserved.",
    },
    {
      title: "Read now, narrate later",
      sub: "Open it straight away, or prepare voice narration.",
    },
  ],
  pdf: [
    {
      title: "Text and scanned pages",
      sub: "Embedded text is lifted, and scanned pages use OCR.",
    },
    {
      title: "Original pages kept",
      sub: "The Reader shows the PDF exactly as it looks.",
    },
    {
      title: "Read now, narrate later",
      sub: "Open it straight away, or prepare voice narration.",
    },
  ],
  html: [
    {
      title: "Headings and structure",
      sub: "HTML headings become chapters and sections.",
    },
    {
      title: "Clean text for narration",
      sub: "The content is converted to Markdown.",
    },
    {
      title: "Read now, narrate later",
      sub: "Open it straight away, or prepare voice narration.",
    },
  ],
  text: [
    {
      title: "Paragraphs and headings",
      sub: "Standalone chapter lines become headings.",
    },
    {
      title: "Plain text stays simple",
      sub: "The Reader shows it as a clean book page.",
    },
    {
      title: "Read now, narrate later",
      sub: "Open it straight away, or prepare voice narration.",
    },
  ],
  audiobook: [
    {
      title: "Chapters from the file",
      sub: "M4B chapter markers keep their names and order.",
    },
    {
      title: "Original narration plays",
      sub: "Dialogos never regenerates audiobook audio.",
    },
    {
      title: "Transcribe when you want",
      sub: "Deepgram can add text and word highlighting.",
    },
  ],
};

export function ImportSheet({
  picked,
  kind,
  allowedKinds,
  onChangeKind,
  onCancel,
  onConfirm,
  importing,
}: ImportSheetProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const textLabel = documentTypeLabel("text", picked.name);
  const [textFormat, setTextFormat] = useState<"TXT" | "MD">(
    textLabel === "MD" ? "MD" : "TXT",
  );
  const labelFor = (option: DocumentKind) =>
    option === "text" ? textLabel : TAB_LABELS[option];
  const tabs: { key: string; label: string; kind: DocumentKind }[] = [];

  for (const option of allowedKinds) {
    if (option === "text") {
      tabs.push({ key: "text-txt", label: "TXT", kind: option });
      tabs.push({ key: "text-md", label: "MD", kind: option });
    } else {
      tabs.push({ key: option, label: TAB_LABELS[option], kind: option });
    }
  }

  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent>
      <View style={styles.root}>
        <Pressable
          accessibilityLabel="Cancel import"
          onPress={onCancel}
          style={styles.backdrop}
        />
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={styles.eyebrow}>Import</Text>
                <Text style={styles.title}>Ready to add</Text>
              </View>
              <Pressable
                accessibilityLabel="Cancel import"
                accessibilityRole="button"
                hitSlop={10}
                onPress={onCancel}
              >
                <CloseIcon color={colors.ink} size={18} />
              </Pressable>
            </View>

            <View style={styles.fileRow}>
              <View style={styles.fileCover}>
                <Text style={styles.fileCoverText}>
                  {kind === "text" && textLabel === "MD"
                    ? "M"
                    : KIND_LETTERS[kind]}
                </Text>
              </View>
              <View style={styles.fileInfo}>
                <Text numberOfLines={1} style={styles.fileName}>
                  {picked.name}
                </Text>
                <Text style={styles.fileMeta}>
                  {picked.size ? `${formatBytes(picked.size)} · ` : ""}
                  {labelFor(kind)} detected
                </Text>
              </View>
            </View>

            <View style={styles.tabs}>
              {tabs.map((tab) => {
                const active =
                  tab.kind === kind &&
                  (tab.kind !== "text" ||
                    tab.key === (textFormat === "MD" ? "text-md" : "text-txt"));

                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    key={tab.key}
                    onPress={() => {
                      if (tab.kind === "text") {
                        setTextFormat(tab.key === "text-md" ? "MD" : "TXT");
                      }

                      onChangeKind(tab.kind);
                    }}
                    style={[styles.tab, active ? styles.tabActive : null]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        active ? styles.tabTextActive : null,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.points}>
              {IMPORT_POINTS[kind].map((point, index) => (
                <View key={point.title} style={styles.pointRow}>
                  <Text style={styles.pointNumber}>
                    {String(index + 1).padStart(2, "0")}
                  </Text>
                  <View style={styles.pointText}>
                    <Text style={styles.pointTitle}>{point.title}</Text>
                    <Text style={styles.pointSub}>{point.sub}</Text>
                  </View>
                </View>
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={importing}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.pressed,
                importing && styles.disabled,
              ]}
            >
              <Text style={styles.addText}>
                {importing ? "Adding..." : "Add to library"}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "flex-end",
    },
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0, 0, 0, 0.55)",
    },
    sheet: {
      maxHeight: "78%",
      borderTopColor: colors.line,
      borderTopWidth: 1,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md2,
      paddingTop: spacing.md,
      paddingBottom: spacing.xl,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    headerText: {
      gap: 2,
    },
    eyebrow: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: colors.muted,
    },
    title: {
      fontFamily: fonts.display,
      fontSize: 30,
      lineHeight: 33,
      color: colors.ink,
    },
    fileRow: {
      marginTop: spacing.md,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm2,
      paddingBottom: spacing.md,
      borderBottomColor: colors.line,
      borderBottomWidth: 1,
    },
    fileCover: {
      width: 64,
      height: 64,
      alignItems: "center",
      justifyContent: "center",
      borderColor: colors.line,
      borderWidth: 1,
    },
    fileCoverText: {
      fontFamily: fonts.display,
      fontSize: 30,
      color: colors.ink,
    },
    fileInfo: {
      flex: 1,
      minWidth: 0,
      gap: 4,
    },
    fileName: {
      fontFamily: fonts.display,
      fontSize: 24,
      lineHeight: 27,
      color: colors.ink,
    },
    fileMeta: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: colors.muted,
    },
    tabs: {
      marginTop: spacing.md,
      flexDirection: "row",
      borderColor: colors.line,
      borderWidth: 1,
    },
    tab: {
      flex: 1,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRightColor: colors.line,
      borderRightWidth: 1,
    },
    tabActive: {
      backgroundColor: colors.accent,
    },
    tabText: {
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      letterSpacing: 1,
      textTransform: "uppercase",
      color: colors.muted,
    },
    tabTextActive: {
      color: colors.accentInk,
    },
    points: {
      marginTop: spacing.sm,
    },
    pointRow: {
      flexDirection: "row",
      gap: spacing.sm2,
      paddingVertical: spacing.sm2,
      borderBottomColor: colors.line,
      borderBottomWidth: 1,
    },
    pointNumber: {
      width: 22,
      fontFamily: fonts.uiMedium,
      fontSize: 10,
      color: colors.faint,
    },
    pointText: {
      flex: 1,
      gap: 3,
    },
    pointTitle: {
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 24,
      color: colors.ink,
    },
    pointSub: {
      fontFamily: fonts.ui,
      fontSize: 13,
      lineHeight: 19,
      color: colors.muted,
    },
    addButton: {
      marginTop: spacing.md,
      height: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: colors.ink,
    },
    pressed: {
      opacity: 0.85,
    },
    disabled: {
      opacity: 0.5,
    },
    addText: {
      fontFamily: fonts.uiMedium,
      fontSize: 15,
      color: colors.ground,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);
