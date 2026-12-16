import {
  Directory,
  EncodingType,
  File,
  FileMode,
  Paths,
} from "expo-file-system";

const DIALOGOS_DIRECTORY = "dialogos";
const DOCUMENTS_DIRECTORY = "documents";
const SOURCE_PDF_NAME = "source.pdf";
const MARKDOWN_NAME = "document.md";

function documentsDirectory() {
  return new Directory(
    Paths.document,
    DIALOGOS_DIRECTORY,
    DOCUMENTS_DIRECTORY,
  );
}

export function ensureDocumentsDirectory() {
  const directory = documentsDirectory();

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  return directory;
}

export function documentDirectory(documentId: string) {
  return new Directory(ensureDocumentsDirectory(), documentId);
}

export function ensureDocumentDirectory(documentId: string) {
  const directory = documentDirectory(documentId);

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  return directory;
}

export function sourcePdfFile(documentId: string) {
  return new File(ensureDocumentDirectory(documentId), SOURCE_PDF_NAME);
}

export function markdownFile(documentId: string) {
  return new File(ensureDocumentDirectory(documentId), MARKDOWN_NAME);
}

export function hasSourcePdf(documentId: string) {
  return new File(
    documentsDirectory(),
    documentId,
    SOURCE_PDF_NAME,
  ).exists;
}

export function hasMarkdownFile(documentId: string) {
  return new File(documentsDirectory(), documentId, MARKDOWN_NAME).exists;
}

export async function copyPdfToDocument(
  documentId: string,
  pickedUri: string,
) {
  const destination = sourcePdfFile(documentId);
  const pickedFile = new File(pickedUri);

  try {
    await pickedFile.copy(destination, { overwrite: true });
  } catch {
    throw new Error(
      "Dialogos cannot read the selected file. Select the PDF again.",
    );
  }

  if (!destination.exists || destination.size <= 0) {
    throw new Error("Dialogos cannot read the selected PDF.");
  }

  return destination;
}

export function isReadablePdf(documentId: string) {
  const file = sourcePdfFile(documentId);

  if (!file.exists || file.size < 5) {
    return false;
  }

  let handle: ReturnType<File["open"]> | null = null;

  try {
    handle = file.open(FileMode.ReadOnly);
    const headerBytes = handle.readBytesSync(Math.min(1024, file.size));
    let header = "";

    for (let index = 0; index < headerBytes.length; index += 1) {
      header += String.fromCharCode(headerBytes[index]);
    }

    return header.includes("%PDF-");
  } catch {
    return false;
  } finally {
    try {
      handle?.close();
    } catch {
      // Ignore close errors for a read-only handle.
    }
  }
}

export async function readSourcePdfBase64(documentId: string) {
  const file = new File(documentsDirectory(), documentId, SOURCE_PDF_NAME);

  if (!file.exists) {
    throw new Error(
      "The saved PDF is missing. Delete this document and import it again.",
    );
  }

  const base64 = await file.base64();

  if (!base64) {
    throw new Error("Dialogos cannot read the saved PDF. Try again.");
  }

  return base64;
}

export async function writeAndConfirmMarkdown(
  documentId: string,
  markdown: string,
) {
  const file = markdownFile(documentId);

  await file.write(markdown, { encoding: EncodingType.UTF8 });

  if (!file.exists || file.size <= 0) {
    throw new Error("Dialogos could not confirm that the Markdown was saved.");
  }

  const savedMarkdown = await file.text();

  if (savedMarkdown !== markdown) {
    throw new Error("Dialogos could not confirm that the Markdown was saved.");
  }

  return file.size;
}

export async function readMarkdown(documentId: string) {
  const file = new File(documentsDirectory(), documentId, MARKDOWN_NAME);

  if (!file.exists) {
    throw new Error("The Markdown file for this document is missing.");
  }

  return file.text();
}

export function deleteSourcePdf(documentId: string) {
  const file = new File(documentsDirectory(), documentId, SOURCE_PDF_NAME);

  if (file.exists) {
    file.delete();
  }
}

export function deleteMarkdown(documentId: string) {
  const file = new File(documentsDirectory(), documentId, MARKDOWN_NAME);

  if (file.exists) {
    file.delete();
  }
}

export function deleteDocumentFiles(documentId: string) {
  const directory = new Directory(documentsDirectory(), documentId);

  if (directory.exists) {
    directory.delete();
  }
}

export function getDocumentStorageBytes(documentId: string) {
  const directory = new Directory(documentsDirectory(), documentId);

  if (!directory.exists) {
    return 0;
  }

  let total = 0;

  try {
    const entries = directory.list();

    for (const entry of entries) {
      if (entry instanceof File) {
        total += entry.exists ? entry.size : 0;
      } else if (entry instanceof Directory && entry.exists) {
        total += entry.size ?? 0;
      }
    }
  } catch {
    return 0;
  }

  return total;
}
