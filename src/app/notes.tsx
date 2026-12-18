import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PromptSheet } from "@/components/PromptSheet";
import { SectionLabel } from "@/components/SectionLabel";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from "@/components/icons";
import { useNotes } from "@/notes/NotesContext";
import type { Note } from "@/notes/types";
import { noteSummary } from "@/notes/types";
import { colors, fonts, radii, spacing } from "@/theme";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatWhen(timestamp: number) {
  const date = new Date(timestamp);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return "Today";
  }

  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

function documentNames(note: Note) {
  const names: string[] = [];

  for (const point of note.points) {
    if (point.documentTitle && !names.includes(point.documentTitle)) {
      names.push(point.documentTitle);
    }
  }

  return names.join(" · ");
}

function previewQuote(note: Note) {
  const passage = note.points[0]?.passage ?? "";
  return passage.length > 140 ? `${passage.slice(0, 140)}…` : passage;
}

export default function NotesScreen() {
  const router = useRouter();
  const { notes, hydrated, createNote } = useNotes();
  const [creating, setCreating] = useState(false);
  const sorted = [...notes].sort(
    (left, right) => right.updatedAt - left.updatedAt,
  );
  const featured = sorted[0];
  const rest = sorted.slice(1);
  const totalPoints = notes.reduce((sum, note) => sum + note.points.length, 0);

  function openNote(note: Note) {
    router.push({ pathname: "/note/[id]", params: { id: note.id } });
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.topbar}>
        <Pressable
          accessibilityLabel="Back to library"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.abButton}
        >
          <ChevronLeftIcon color={colors.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={styles.newButton}
        >
          <PlusIcon color={colors.accentInk} size={13} />
          <Text style={styles.newButtonText}>New note</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headTop}>
          <Text style={styles.eyebrow}>All notes</Text>
          <Text style={styles.count}>
            {notes.length} {notes.length === 1 ? "note" : "notes"} ·{" "}
            {totalPoints} {totalPoints === 1 ? "point" : "points"}
          </Text>
        </View>
        <Text style={styles.h1}>Notes</Text>
        <Text style={styles.sub}>
          Passages you kept, with your thoughts beside them.
        </Text>

        {!hydrated ? (
          <Text style={styles.emptyText}>Loading notes</Text>
        ) : !featured ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No notes yet</Text>
            <Text style={styles.emptyText}>
              Create a note, or save a passage from the Reader with Save to
              notes.
            </Text>
          </View>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => openNote(featured)}
              style={({ pressed }) => [
                styles.featured,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.featuredTop}>
                <Text style={styles.featuredLabel}>Latest note</Text>
                <Text style={styles.when}>
                  {formatWhen(featured.updatedAt)}
                </Text>
              </View>
              <Text style={styles.featuredTitle}>{featured.title}</Text>
              {featured.points.length > 0 ? (
                <Text style={styles.featuredQuote}>
                  <Text style={styles.quoteMark}>“</Text>
                  {previewQuote(featured)}
                </Text>
              ) : null}
              <View style={styles.featuredFoot}>
                <View style={styles.featuredMeta}>
                  <Text style={styles.metaText}>{noteSummary(featured)}</Text>
                  <Text numberOfLines={1} style={styles.docNames}>
                    {documentNames(featured)}
                  </Text>
                </View>
                <View style={styles.openButton}>
                  <ChevronRightIcon color={colors.accentInk} size={15} />
                </View>
              </View>
            </Pressable>

            {rest.length > 0 ? (
              <>
                <View style={styles.section}>
                  <SectionLabel label="More notes" />
                </View>
                <View>
                  {rest.map((note) => (
                    <Pressable
                      accessibilityRole="button"
                      key={note.id}
                      onPress={() => openNote(note)}
                      style={({ pressed }) => [
                        styles.row,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.rowMain}>
                        <View style={styles.rowTop}>
                          <Text numberOfLines={1} style={styles.rowTitle}>
                            {note.title}
                          </Text>
                          <Text style={styles.when}>
                            {formatWhen(note.updatedAt)}
                          </Text>
                        </View>
                        {note.points.length > 0 ? (
                          <Text numberOfLines={1} style={styles.rowQuote}>
                            “{previewQuote(note)}”
                          </Text>
                        ) : null}
                        <View style={styles.rowMeta}>
                          <Text style={styles.metaText}>
                            {noteSummary(note)}
                          </Text>
                          <Text numberOfLines={1} style={styles.docNames}>
                            {documentNames(note)}
                          </Text>
                        </View>
                      </View>
                      <ChevronRightIcon color={colors.faint} />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {creating ? (
        <PromptSheet
          eyebrow="New note"
          onSubmit={(title) => {
            setCreating(false);
            void createNote(title).then((note) => openNote(note));
          }}
          onClose={() => setCreating(false)}
          placeholder="For example, Attention and solitude"
          submitLabel="Create note"
          title="Name this note"
          visible
        />
      ) : null}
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
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.accent,
  },
  newButtonText: {
    fontFamily: fonts.uiMedium,
    fontSize: 12,
    color: colors.accentInk,
  },
  content: {
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.xl,
  },
  headTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  count: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.faint,
  },
  h1: {
    marginTop: 8,
    fontFamily: fonts.displayLight,
    fontSize: 40,
    lineHeight: 41,
    letterSpacing: -1.2,
    color: colors.ink,
  },
  sub: {
    marginTop: 8,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  featured: {
    marginTop: spacing.md2,
    borderRadius: radii.lg,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  featuredTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  featuredLabel: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
  },
  when: {
    fontFamily: fonts.mono,
    fontSize: 9.5,
    color: colors.faint,
  },
  featuredTitle: {
    marginTop: 10,
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.ink,
  },
  featuredQuote: {
    marginTop: 10,
    fontFamily: fonts.display,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  quoteMark: {
    color: colors.accent,
  },
  featuredFoot: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  featuredMeta: {
    flex: 1,
    gap: 3,
  },
  metaText: {
    fontFamily: fonts.mono,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  docNames: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.faint,
  },
  openButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  section: {
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 14,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
  rowMain: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowTitle: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 23,
    color: colors.ink,
  },
  rowQuote: {
    fontFamily: fonts.display,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
  },
  rowMeta: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  emptyCard: {
    marginTop: spacing.md2,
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
    marginTop: spacing.md2,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  pressed: {
    opacity: 0.72,
  },
});
