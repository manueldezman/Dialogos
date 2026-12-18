import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Note, NotePoint } from "./types";

const STORAGE_KEY = "@dialogos/notes";

type NewPoint = Omit<NotePoint, "id" | "createdAt">;

type NotesContextValue = {
  notes: Note[];
  hydrated: boolean;
  createNote: (title: string) => Promise<Note>;
  renameNote: (noteId: string, title: string) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  addPoint: (noteId: string, point: NewPoint) => Promise<void>;
  updatePointComment: (
    noteId: string,
    pointId: string,
    comment: string,
  ) => Promise<void>;
  deletePoint: (noteId: string, pointId: string) => Promise<void>;
};

const NotesContext = createContext<NotesContextValue | null>(null);

function createId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function normalizeNote(raw: unknown): Note | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const value = raw as Record<string, unknown>;

  if (typeof value.id !== "string" || !value.id) {
    return null;
  }

  const points = Array.isArray(value.points)
    ? value.points
        .map((point): NotePoint | null => {
          if (!point || typeof point !== "object") {
            return null;
          }

          const entry = point as Record<string, unknown>;

          if (
            typeof entry.id !== "string" ||
            typeof entry.passage !== "string"
          ) {
            return null;
          }

          return {
            id: entry.id,
            documentId:
              typeof entry.documentId === "string" ? entry.documentId : "",
            documentTitle:
              typeof entry.documentTitle === "string"
                ? entry.documentTitle
                : "",
            passage: entry.passage,
            comment: typeof entry.comment === "string" ? entry.comment : "",
            page: typeof entry.page === "number" ? entry.page : null,
            paragraphIndex:
              typeof entry.paragraphIndex === "number"
                ? entry.paragraphIndex
                : null,
            createdAt:
              typeof entry.createdAt === "number"
                ? entry.createdAt
                : Date.now(),
          };
        })
        .filter((point): point is NotePoint => point !== null)
    : [];

  return {
    id: value.id,
    title: typeof value.title === "string" ? value.title : "Untitled note",
    createdAt:
      typeof value.createdAt === "number" ? value.createdAt : Date.now(),
    updatedAt:
      typeof value.updatedAt === "number" ? value.updatedAt : Date.now(),
    points,
  };
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const notesRef = useRef<Note[]>([]);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) {
          return;
        }

        const parsed: unknown = JSON.parse(raw);
        const list = Array.isArray(parsed)
          ? parsed
              .map(normalizeNote)
              .filter((note): note is Note => note !== null)
          : [];
        notesRef.current = list;
        setNotes(list);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setHydrated(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((next: Note[]) => {
    notesRef.current = next;
    setNotes(next);
    const task = writeQueueRef.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)));
    writeQueueRef.current = task.catch(() => undefined);
    return task;
  }, []);

  const createNote = useCallback(
    async (title: string) => {
      const now = Date.now();
      const note: Note = {
        id: createId("note"),
        title: title.trim() || "Untitled note",
        createdAt: now,
        updatedAt: now,
        points: [],
      };
      await commit([note, ...notesRef.current]);
      return note;
    },
    [commit],
  );

  const renameNote = useCallback(
    async (noteId: string, title: string) => {
      await commit(
        notesRef.current.map((note) =>
          note.id === noteId
            ? {
                ...note,
                title: title.trim() || note.title,
                updatedAt: Date.now(),
              }
            : note,
        ),
      );
    },
    [commit],
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      await commit(notesRef.current.filter((note) => note.id !== noteId));
    },
    [commit],
  );

  const addPoint = useCallback(
    async (noteId: string, point: NewPoint) => {
      const now = Date.now();
      const saved: NotePoint = {
        ...point,
        id: createId("point"),
        createdAt: now,
      };
      await commit(
        notesRef.current.map((note) =>
          note.id === noteId
            ? {
                ...note,
                points: [...note.points, saved],
                updatedAt: now,
              }
            : note,
        ),
      );
    },
    [commit],
  );

  const updatePointComment = useCallback(
    async (noteId: string, pointId: string, comment: string) => {
      await commit(
        notesRef.current.map((note) =>
          note.id === noteId
            ? {
                ...note,
                updatedAt: Date.now(),
                points: note.points.map((point) =>
                  point.id === pointId ? { ...point, comment } : point,
                ),
              }
            : note,
        ),
      );
    },
    [commit],
  );

  const deletePoint = useCallback(
    async (noteId: string, pointId: string) => {
      await commit(
        notesRef.current.map((note) =>
          note.id === noteId
            ? {
                ...note,
                updatedAt: Date.now(),
                points: note.points.filter((point) => point.id !== pointId),
              }
            : note,
        ),
      );
    },
    [commit],
  );

  const value = useMemo(
    () => ({
      notes,
      hydrated,
      createNote,
      renameNote,
      deleteNote,
      addPoint,
      updatePointComment,
      deletePoint,
    }),
    [
      addPoint,
      createNote,
      deleteNote,
      deletePoint,
      hydrated,
      notes,
      renameNote,
      updatePointComment,
    ],
  );

  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}

export function useNotes() {
  const context = useContext(NotesContext);

  if (!context) {
    throw new Error("useNotes must be used inside NotesProvider.");
  }

  return context;
}
