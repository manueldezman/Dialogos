export type NotePoint = {
  id: string;
  documentId: string;
  documentTitle: string;
  passage: string;
  comment: string;
  page: number | null;
  paragraphIndex: number | null;
  createdAt: number;
};

export type Note = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  points: NotePoint[];
};

export function noteDocumentCount(note: Note) {
  return new Set(note.points.map((point) => point.documentId)).size;
}

export function noteSummary(note: Note) {
  const points = note.points.length;
  const documents = noteDocumentCount(note);

  return `${points} ${points === 1 ? "point" : "points"} · ${documents} ${
    documents === 1 ? "document" : "documents"
  }`;
}
