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
import { colors, fonts, radii, spacing } from "@/theme";

type SortMode = "added" | "oldest" | "newest" | "document";

const SORT_LABELS: Record<SortMode, string> = {
  added: "Added",
  oldest: "Oldest",
  newest: "Newest",
  document: "By document",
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
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const noteId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { documents } = useDocuments();
  const { notes, renameNote, deleteNote, updatePointComment, deletePoint } =
    useNotes();
  const note = notes.find((item) => item.id === noteId);
  const [sortMode, setSortMode] = useState<SortMode>("added");
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deletingOpen, setDeletingOpen] = useState(false);
  const [editingPoint, setEditingPoint] = useState<NotePoint | null>(null);
  const [pointMenu, setPointMenu] = useState<NotePoint | null>(null);

  if (!note) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safeArea}>
        <View style={styles.topbar}>
          <Pressable
            accessibilityLabel="Back to notes"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.abButton}
          >
            <ChevronLeftIcon color={colors.ink} />
          </Pressable>
        </View>
        <View style={styles.content}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Note not found</Text>
            <Text style={styles.emptyText}>
              This note may have been deleted. Go back to the notes list.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const points = sortedPoints(note.points, sortMode);
  const noteMenuItems: AppMenuItem[] = [
    { label: "Rename note", onPress: () => setRenaming(true) },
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

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.topbar}>
        <Pressable
          accessibilityLabel="Back to notes"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.abButton}
        >
          <ChevronLeftIcon color={colors.ink} />
        </Pressable>
        <Pressable
          accessibilityLabel="Note options"
          accessibilityRole="button"
          onPress={() => setNoteMenuOpen(true)}
          style={styles.abButton}
        >
          <MoreIcon color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>Note</Text>
        <Text style={styles.h1}>{note.title}</Text>
        <Text style={styles.meta}>{noteSummary(note)}</Text>

        <View style={styles.sortRow}>
          {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: mode === sortMode }}
              key={mode}
              onPress={() => setSortMode(mode)}
              style={[
                styles.sortChip,
                mode === sortMode ? styles.sortChipOn : null,
              ]}
            >
              <Text
                style={[
                  styles.sortText,
                  mode === sortMode ? styles.sortTextOn : null,
                ]}
              >
                {SORT_LABELS[mode]}
              </Text>
            </Pressable>
          ))}
        </View>

        {points.length === 0 ? (
          <View style={styles.emptyCard}>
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
              <View key={point.id} style={styles.pointCard}>
                <Text style={styles.pointQuote}>“{point.passage}”</Text>
                {point.comment ? (
                  <Text style={styles.pointComment}>{point.comment}</Text>
                ) : null}
                <View style={styles.pointFoot}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/reader",
                        params: {
                          documentId: point.documentId,
                          page: point.page ? String(point.page) : undefined,
                        },
                      })
                    }
                    style={styles.sourceLink}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.sourceText,
                        sourceExists ? null : styles.sourceMissing,
                      ]}
                    >
                      {point.documentTitle || "Source document"}
                      {point.page ? ` · page ${point.page}` : ""}
                      {sourceExists ? "" : " · deleted"}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Point options"
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => setPointMenu(point)}
                  >
                    <MoreIcon color={colors.faint} size={16} />
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <AppMenu
        items={noteMenuItems}
        onClose={() => setNoteMenuOpen(false)}
        title={note.title}
        visible={noteMenuOpen}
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md2,
    paddingVertical: spacing.sm,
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
  content: {
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.xl,
  },
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  h1: {
    marginTop: 8,
    fontFamily: fonts.displayLight,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -1.14,
    color: colors.ink,
  },
  meta: {
    marginTop: 8,
    fontFamily: fonts.mono,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.faint,
  },
  sortRow: {
    marginTop: spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  sortChip: {
    height: 32,
    justifyContent: "center",
    borderRadius: 999,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
  },
  sortChipOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  sortText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    textTransform: "uppercase",
    color: colors.muted,
  },
  sortTextOn: {
    color: colors.accent,
  },
  pointCard: {
    marginTop: spacing.sm,
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderLeftColor: colors.accent,
    borderLeftWidth: 2,
  },
  pointQuote: {
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 23,
    color: colors.ink,
  },
  pointComment: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  pointFoot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sourceLink: {
    flex: 1,
  },
  sourceText: {
    fontFamily: fonts.mono,
    fontSize: 9.5,
    letterSpacing: 0.3,
    textTransform: "uppercase",
    color: colors.accent,
  },
  sourceMissing: {
    color: colors.danger,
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
});
