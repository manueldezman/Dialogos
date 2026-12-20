import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppMenu, type AppMenuItem } from "@/components/AppMenu";
import { PromptSheet } from "@/components/PromptSheet";
import { ChevronLeftIcon, MoreIcon } from "@/components/icons";
import { useDocuments } from "@/context/DocumentsContext";
import { useNotes } from "@/notes/NotesContext";
import type { NotePoint } from "@/notes/types";
import { noteSummary } from "@/notes/types";
import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type SortMode = "added" | "oldest" | "newest" | "document";

const SORT_LABELS: Record<SortMode, string> = {
  added: "Order added",
  oldest: "Oldest first",
  newest: "Newest first",
  document: "Group by document",
};

function sortedPoints(points: NotePoint[], mode: SortMode) {
  const list = [...points];

  if (mode === "oldest") {
    list.sort((left, right) => left.createdAt - right.createdAt);
  } else if (mode === "newest") {
    list.sort((left, right) => right.createdAt - left.createdAt);
  } else if (mode === "document") {
    list.sort((left, right) =>
      left.documentTitle.localeCompare(right.documentTitle),
    );
  }

  return list;
}

export default function NoteDetailScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const noteId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { documents } = useDocuments();
  const { notes, renameNote, deleteNote, updatePointComment, deletePoint } =
    useNotes();
  const note = notes.find((item) => item.id === noteId);
  const [sortMode, setSortMode] = useState<SortMode>("added");
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deletingOpen, setDeletingOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<NotePoint | null>(null);
  const [pointMenu, setPointMenu] = useState<NotePoint | null>(null);

  if (!note) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel="Back to notes"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.side}
          >
            <ChevronLeftIcon color={colors.ink} size={18} />
          </Pressable>
          <Text style={styles.topBarTitle}>Note</Text>
          <View style={styles.side} />
        </View>
        <View style={styles.content}>
          <Text style={styles.emptyTitle}>Note not found</Text>
          <Text style={styles.emptyText}>
            This note may have been deleted. Go back to the notes list.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const points = sortedPoints(note.points, sortMode);
  const noteMenuItems: AppMenuItem[] = [
    { label: "Rename note", onPress: () => setRenaming(true) },
    ...(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => ({
      label: `Sort: ${SORT_LABELS[mode]}`,
      onPress: () => setSortMode(mode),
    })),
    {
      label: "Delete note",
      tone: "danger",
      onPress: () => setDeletingOpen(true),
    },
  ];
  const pointMenuItems: AppMenuItem[] = pointMenu
    ? [
        {
          label: "Edit comment",
          onPress: () => setEditingPoint(pointMenu),
        },
        {
          label: "Open source document",
          onPress: () =>
            router.push({
              pathname: "/reader",
              params: {
                documentId: pointMenu.documentId,
                page: pointMenu.page ? String(pointMenu.page) : undefined,
              },
            }),
        },
        {
          label: "Delete point",
          tone: "danger",
          onPress: () => void deletePoint(note.id, pointMenu.id),
        },
      ]
    : [];
  const firstPoint = points[0];

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel="Back to notes"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.side}
        >
          <ChevronLeftIcon color={colors.ink} size={18} />
        </Pressable>
        <Text style={styles.topBarTitle}>Note · Saved points</Text>
        <Pressable
          accessibilityLabel="Note options"
          accessibilityRole="button"
          onPress={() => setMenuOpen(true)}
          style={[styles.side, styles.sideRight]}
        >
          <MoreIcon color={colors.ink} size={18} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{note.title}</Text>
        <Text style={styles.meta}>{noteSummary(note)}</Text>
        <View style={styles.rule} />

        {points.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={styles.emptyTitle}>No saved points</Text>
            <Text style={styles.emptyText}>
              Select text in the Reader and use Save to notes.
            </Text>
          </View>
        ) : (
          points.map((point) => {
            const sourceExists = documents.some(
              (document) => document.id === point.documentId,
            );

            return (
              <View key={point.id}>
                <Pressable
                  accessibilityRole="button"
                  onLongPress={() => setPointMenu(point)}
                  onPress={() =>
                    router.push({
                      pathname: "/reader",
                      params: {
                        documentId: point.documentId,
                        page: point.page ? String(point.page) : undefined,
                      },
                    })
                  }
                  style={styles.pointHead}
                >
                  <Text numberOfLines={1} style={styles.pointSource}>
                    {point.documentTitle || "Source document"}
                    {point.page ? ` · p.${point.page}` : ""}
                    {sourceExists ? "" : " · deleted"}
                  </Text>
                  <Text style={styles.pointArrow}>↗</Text>
                </Pressable>

                <Text style={styles.pointQuote}>“{point.passage}”</Text>

                {point.comment ? (
                  <View style={styles.commentBlock}>
                    <Text style={styles.commentLabel}>My note</Text>
                    <Text style={styles.commentText}>{point.comment}</Text>
                  </View>
                ) : null}

                <View style={styles.rule} />
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/")}
          style={styles.key}
        >
          <Text style={styles.keyText}>+ Add point</Text>
        </Pressable>
        <View style={styles.keyDivider} />
        <Pressable
          accessibilityRole="button"
          disabled={!firstPoint}
          onPress={() =>
            firstPoint
              ? router.push({
                  pathname: "/reader",
                  params: {
                    documentId: firstPoint.documentId,
                    page: firstPoint.page ? String(firstPoint.page) : undefined,
                  },
                })
              : undefined
          }
          style={[styles.key, !firstPoint && styles.keyDisabled]}
        >
          <Text style={styles.keyText}>↗ Open source</Text>
        </Pressable>
      </View>

      <AppMenu
        items={noteMenuItems}
        onClose={() => setMenuOpen(false)}
        title={note.title}
        visible={menuOpen}
      />

      {deletingOpen ? (
        <AppMenu
          items={[
            {
              label: "Delete note",
              tone: "danger",
              onPress: () => {
                void deleteNote(note.id).then(() => router.back());
              },
            },
          ]}
          onClose={() => setDeletingOpen(false)}
          subtitle="This removes the note and its saved points. The source documents stay in the library."
          title="Delete note?"
          visible
        />
      ) : null}

      {renaming ? (
        <PromptSheet
          eyebrow="Rename"
          initialValue={note.title}
          onSubmit={(title) => {
            setRenaming(false);
            void renameNote(note.id, title);
          }}
          onClose={() => setRenaming(false)}
          submitLabel="Rename"
          title="Note name"
          visible
        />
      ) : null}

      {editingPoint ? (
        <PromptSheet
          eyebrow="Comment"
          initialValue={editingPoint.comment}
          multiline
          onSubmit={(comment) => {
            const point = editingPoint;
            setEditingPoint(null);
            void updatePointComment(note.id, point.id, comment);
          }}
          onClose={() => setEditingPoint(null)}
          placeholder="Your explanation, interpretation, or idea"
          submitLabel="Save comment"
          title="Your comment"
          visible
        />
      ) : null}

      <AppMenu
        items={pointMenuItems}
        onClose={() => setPointMenu(null)}
        title="Saved point"
        visible={pointMenu !== null}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 48,
    paddingHorizontal: spacing.md2,
    paddingTop: spacing.xs,
  },
  side: {
    width: 52,
  },
  sideRight: {
    alignItems: "flex-end",
  },
  topBarTitle: {
    flex: 1,
    textAlign: "center",
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  content: {
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.xl,
  },
  title: {
    marginTop: spacing.md,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -1,
    color: colors.ink,
  },
  meta: {
    marginTop: 10,
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.muted,
  },
  rule: {
    marginTop: spacing.md,
    height: 1,
    backgroundColor: colors.line,
  },
  pointHead: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  pointSource: {
    flex: 1,
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.muted,
  },
  pointArrow: {
    fontFamily: fonts.ui,
    fontSize: 16,
    color: colors.muted,
  },
  pointQuote: {
    marginTop: spacing.sm,
    fontFamily: fonts.displayItalic,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink,
  },
  commentBlock: {
    marginTop: spacing.sm2,
    borderLeftColor: colors.accent,
    borderLeftWidth: 2,
    paddingLeft: spacing.sm2,
    gap: 3,
  },
  commentLabel: {
    fontFamily: fonts.uiSemibold,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
  },
  commentText: {
    fontFamily: fonts.ui,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
  footer: {
    flexDirection: "row",
    height: 56,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    backgroundColor: colors.background,
  },
  key: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keyDisabled: {
    opacity: 0.4,
  },
  keyDivider: {
    width: 1,
    marginVertical: 8,
    backgroundColor: colors.line,
  },
  keyText: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.ink,
  },
  emptyBlock: {
    marginTop: spacing.lg,
    gap: spacing.xs,
  },
  emptyTitle: {
    marginTop: spacing.md,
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
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

