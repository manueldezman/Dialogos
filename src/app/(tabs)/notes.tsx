import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { PromptSheet } from "@/components/PromptSheet";
import { PlusIcon } from "@/components/icons";
import { Screen } from "@/components/Screen";
import { useNotes } from "@/notes/NotesContext";
import type { Note } from "@/notes/types";
import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

export default function NotesScreen() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const { notes, hydrated, createNote } = useNotes();
  const [creating, setCreating] = useState(false);
  const sorted = [...notes].sort(
    (left, right) => right.updatedAt - left.updatedAt,
  );

  function openNote(note: Note) {
    router.push({ pathname: "/note/[id]", params: { id: note.id } });
  }

  return (
    <Screen title="Notes" hideHeader>
      <View style={styles.topline}>
        <Text style={styles.eyebrow}>Index</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={styles.newButton}
        >
          <PlusIcon color={colors.ink} size={16} />
          <Text style={styles.newButtonText}>New note</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>Notes</Text>

      {!hydrated ? (
        <Text style={styles.emptyText}>Loading notes</Text>
      ) : sorted.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No notes yet</Text>
          <Text style={styles.emptyText}>
            Create a note, or save a passage from the Reader.
          </Text>
        </View>
      ) : (
        sorted.map((note) => (
          <Pressable
            accessibilityRole="button"
            key={note.id}
            onPress={() => openNote(note)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={styles.rowTitle}>{note.title}</Text>
          </Pressable>
        ))
      )}

      {sorted.length > 0 ? <View style={styles.rule} /> : null}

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
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  topline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: spacing.sm,
  },
  eyebrow: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  newButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  newButtonText: {
    fontFamily: fonts.display,
    fontSize: 19,
    color: colors.ink,
  },
  title: {
    marginTop: spacing.md,
    fontFamily: fonts.uiSemibold,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.6,
    color: colors.ink,
  },
  row: {
    paddingVertical: 22,
  },
  rowTitle: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  pressed: {
    opacity: 0.7,
  },
  rule: {
    height: 1,
    backgroundColor: colors.line,
  },
  empty: {
    marginTop: spacing.lg,
    gap: spacing.xs,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
  },
  emptyText: {
    marginTop: spacing.md,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

