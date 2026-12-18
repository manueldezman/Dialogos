import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { BookmarkIcon } from "@/components/icons";
import { useNotes } from "@/notes/NotesContext";
import { colors, fonts, radii, spacing } from "@/theme";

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
  const { notes, createNote, addPoint } = useNotes();
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    notes[0]?.id ?? null,
  );
  const [creating, setCreating] = useState(notes.length === 0);
  const [newTitle, setNewTitle] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSave =
    !saving && (creating ? newTitle.trim().length > 0 : Boolean(selectedNoteId));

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
    <View style={styles.sheet}>
      <View style={styles.header}>
        <View style={styles.tile}>
          <BookmarkIcon color={colors.accent} size={17} />
        </View>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>Save passage</Text>
          <Text style={styles.title}>Save to notes</Text>
        </View>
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
        <Text numberOfLines={4} style={styles.quoteText}>
          “{passage}”
        </Text>
      </View>

      <Text style={styles.label}>Note</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {notes.map((note) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              selected: !creating && selectedNoteId === note.id,
            }}
            key={note.id}
            onPress={() => {
              setCreating(false);
              setSelectedNoteId(note.id);
            }}
            style={[
              styles.chip,
              !creating && selectedNoteId === note.id
                ? styles.chipOn
                : null,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                !creating && selectedNoteId === note.id
                  ? styles.chipTextOn
                  : null,
              ]}
            >
              {note.title}
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={[styles.chip, creating ? styles.chipOn : styles.chipDashed]}
        >
          <Text
            style={[styles.chipText, creating ? styles.chipTextOn : null]}
          >
            + New note
          </Text>
        </Pressable>
      </ScrollView>

      {creating ? (
        <TextInput
          onChangeText={setNewTitle}
          placeholder="Note name"
          placeholderTextColor={colors.faint}
          selectionColor={colors.accent}
          style={styles.input}
          value={newTitle}
        />
      ) : null}

      <Text style={styles.label}>Your comment</Text>
      <TextInput
        multiline
        onChangeText={setComment}
        placeholder="What do you want to remember about this passage?"
        placeholderTextColor={colors.faint}
        selectionColor={colors.accent}
        style={[styles.input, styles.commentInput]}
        textAlignVertical="top"
        value={comment}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <ActionButton
        disabled={!canSave}
        label={saving ? "Saving..." : "Save to notes"}
        variant="primary"
        onPress={() => void handleSave()}
      />
      <Text style={styles.foot}>
        Saved with a link back to {documentTitle}
        {page ? `, page ${page}` : ""}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.sm2,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderColor: colors.line,
    borderWidth: 1,
    borderBottomWidth: 0,
    backgroundColor: colors.surface,
    padding: spacing.md2,
    paddingBottom: spacing.xl,
    shadowColor: "#000000",
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -10 },
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
  },
  heading: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accent,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 27,
    color: colors.ink,
  },
  close: {
    fontFamily: fonts.ui,
    fontSize: 24,
    lineHeight: 26,
    color: colors.muted,
  },
  quoteCard: {
    borderLeftColor: colors.accent,
    borderLeftWidth: 2,
    borderRadius: 12,
    backgroundColor: colors.raised,
    padding: spacing.sm2,
  },
  quoteText: {
    fontFamily: fonts.display,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
  },
  label: {
    marginTop: spacing.xs,
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 1.1,
    textTransform: "uppercase",
    color: colors.muted,
  },
  chips: {
    gap: 6,
    paddingRight: spacing.md,
  },
  chip: {
    height: 32,
    justifyContent: "center",
    borderRadius: 999,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
  },
  chipDashed: {
    borderStyle: "dashed",
  },
  chipOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    fontFamily: fonts.ui,
    fontSize: 12,
    color: colors.muted,
  },
  chipTextOn: {
    color: colors.accent,
  },
  input: {
    height: 44,
    borderRadius: radii.sm,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.ink,
  },
  commentInput: {
    height: 84,
    paddingTop: 10,
    paddingBottom: 10,
  },
  error: {
    fontFamily: fonts.ui,
    fontSize: 12,
    color: colors.danger,
  },
  foot: {
    textAlign: "center",
    fontFamily: fonts.ui,
    fontSize: 11,
    lineHeight: 16,
    color: colors.faint,
  },
});
