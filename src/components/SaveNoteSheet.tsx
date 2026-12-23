import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CheckIcon } from "@/components/icons";
import { useNotes } from "@/notes/NotesContext";
import { fonts, spacing, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

type SaveNoteSheetProps = {
  passage: string;
  documentId: string;
  documentTitle: string;
  page: number | null;
  paragraphIndex: number | null;
  onClose: () => void;
  onSaved?: () => void;
};

export function SaveNoteSheet({
  passage,
  documentId,
  documentTitle,
  page,
  paragraphIndex,
  onClose,
  onSaved,
}: SaveNoteSheetProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { notes, createNote, addPoint } = useNotes();
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    notes[0]?.id ?? null,
  );
  const [creating, setCreating] = useState(notes.length === 0);
  const [newTitle, setNewTitle] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wordCount = passage.split(/\s+/).filter(Boolean).length;
  const canSave =
    !saving &&
    (creating ? newTitle.trim().length > 0 : Boolean(selectedNoteId));

  async function handleSave() {
    if (!canSave) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const noteId = creating
        ? (await createNote(newTitle)).id
        : (selectedNoteId as string);
      await addPoint(noteId, {
        documentId,
        documentTitle,
        passage,
        comment: comment.trim(),
        page,
        paragraphIndex,
      });
      onSaved?.();
      onClose();
    } catch {
      setError("Dialogos could not save this passage. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.overlay}>
      <View style={[styles.topArea, { paddingTop: insets.top + spacing.md2 }]}>
        <View style={styles.topRow}>
          <Text style={styles.topMeta}>
            {documentTitle.toUpperCase()}
            {page ? ` · P.${page}` : ""}
          </Text>
          <Pressable
            accessibilityLabel="Close save to notes"
            accessibilityRole="button"
            hitSlop={10}
            onPress={onClose}
          >
            <Text style={styles.close}>×</Text>
          </Pressable>
        </View>
        <Text numberOfLines={6} style={styles.topPassage}>
          {passage}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.sheet}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.sheetScroll}
      >
        <Text style={styles.eyebrow}>Save passage</Text>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Save to notes</Text>
          <Pressable
            accessibilityLabel="Close save to notes"
            accessibilityRole="button"
            hitSlop={10}
            onPress={onClose}
          >
            <Text style={styles.close}>×</Text>
          </Pressable>
        </View>

        <View style={styles.quoteCard}>
          <View style={styles.quoteHead}>
            <Text style={styles.quoteMeta}>{wordCount} words selected</Text>
            <Text style={styles.quoteMeta}>
              {documentTitle.toUpperCase()}
              {page ? ` · P.${page}` : ""}
            </Text>
          </View>
          <Text style={styles.quoteText}>“{passage}”</Text>
        </View>

        <Text style={styles.listLabel}>Add to note</Text>

        {notes.map((note) => {
          const selected = !creating && selectedNoteId === note.id;

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={note.id}
              onPress={() => {
                setCreating(false);
                setSelectedNoteId(note.id);
              }}
              style={styles.noteRow}
            >
              <Text style={styles.noteTitle}>{note.title}</Text>
              <View style={[styles.radio, selected ? styles.radioOn : null]}>
                {selected ? (
                  <CheckIcon color={colors.accentInk} size={10} />
                ) : null}
              </View>
            </Pressable>
          );
        })}

        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={styles.noteRow}
        >
          <Text style={[styles.noteTitle, styles.newNoteTitle]}>
            + New note
          </Text>
          <View style={[styles.radio, creating ? styles.radioOn : null]}>
            {creating ? <CheckIcon color={colors.accentInk} size={10} /> : null}
          </View>
        </Pressable>

        {creating ? (
          <TextInput
            onChangeText={setNewTitle}
            placeholder="Note name"
            placeholderTextColor={colors.faint}
            selectionColor={colors.accent}
            style={styles.nameInput}
            value={newTitle}
          />
        ) : null}

        <View style={styles.commentBox}>
          <Text style={styles.commentLabel}>
            Personal comment · kept separate from the quote
          </Text>
          <TextInput
            multiline
            onChangeText={setComment}
            placeholder="What do you want to remember about this passage?"
            placeholderTextColor={colors.muted}
            selectionColor={colors.accent}
            style={styles.commentInput}
            textAlignVertical="top"
            value={comment}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={() => void handleSave()}
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.pressed,
            !canSave && styles.saveDisabled,
          ]}
        >
          <Text style={styles.saveText}>
            {saving ? "Saving..." : "Save to notes"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    zIndex: 40,
  },
  topArea: {
    paddingHorizontal: spacing.md2,
    gap: spacing.md,
    flex: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topMeta: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.muted,
  },
  topPassage: {
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 28,
    color: colors.muted,
    opacity: 0.45,
  },
  close: {
    fontFamily: fonts.ui,
    fontSize: 26,
    lineHeight: 28,
    color: colors.ink,
  },
  sheetScroll: {
    flexGrow: 0,
    maxHeight: "72%",
    borderTopColor: colors.line,
    borderTopWidth: 1,
    backgroundColor: colors.surface,
  },
  sheet: {
    paddingHorizontal: spacing.md2,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  eyebrow: {
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 33,
    color: colors.ink,
  },
  quoteCard: {
    marginTop: spacing.xs,
    borderLeftColor: colors.accent,
    borderLeftWidth: 3,
    borderColor: colors.line,
    borderWidth: 1,
    padding: spacing.sm2,
    gap: spacing.xs,
  },
  quoteHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  quoteMeta: {
    fontFamily: fonts.uiMedium,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.muted,
  },
  quoteText: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 26,
    color: colors.ink,
  },
  listLabel: {
    marginTop: spacing.sm,
    fontFamily: fonts.uiMedium,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: colors.muted,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: 13,
  },
  noteTitle: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 25,
    color: colors.ink,
  },
  newNoteTitle: {
    color: colors.muted,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderColor: colors.line,
    borderWidth: 1,
  },
  radioOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  nameInput: {
    height: 44,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.ink,
  },
  commentBox: {
    marginTop: spacing.sm,
    borderColor: colors.line,
    borderWidth: 1,
    padding: spacing.sm2,
  },
  commentLabel: {
    fontFamily: fonts.uiMedium,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.muted,
  },
  commentInput: {
    marginTop: spacing.xs,
    minHeight: 54,
    fontFamily: fonts.ui,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
    padding: 0,
  },
  error: {
    fontFamily: fonts.ui,
    fontSize: 12,
    color: colors.danger,
  },
  saveButton: {
    marginTop: spacing.sm,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.ink,
  },
  pressed: {
    opacity: 0.85,
  },
  saveDisabled: {
    opacity: 0.4,
  },
  saveText: {
    fontFamily: fonts.uiMedium,
    fontSize: 15,
    color: colors.ground,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

