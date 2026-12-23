export type NarrationParagraph = {
  index: number;
  text: string;
  headingLevel?: number;
};

const OCR_PLACEHOLDER = /^\[No readable text found on page \d+\]$/i;
const HORIZONTAL_RULE = /^([-*_]\s*){3,}$/;
const LIST_ITEM = /^\s*(?:[-*+•●▪◦]|\d+[.)])\s+/;

function stripInlineMarkdown(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanBlock(block: string) {
  const lines = block
    .split("\n")
    .map((line) => line.replace(/^\s*#{1,6}\s+/, "").trimEnd());

  return stripInlineMarkdown(lines.join(" "));
}

function pushParagraph(
  paragraphs: Omit<NarrationParagraph, "index">[],
  text: string,
  headingLevel?: number,
) {
  const cleaned = text.trim();

  if (!cleaned || OCR_PLACEHOLDER.test(cleaned)) {
    return;
  }

  paragraphs.push(
    headingLevel ? { text: cleaned, headingLevel } : { text: cleaned },
  );
}

function looksLikePlainHeading(text: string) {
  if (!text || text.length > 80) {
    return false;
  }

  if (/[.!?,;:]$/.test(text)) {
    return false;
  }

  if (
    /^(chapter|book|part|section|act|prologue|epilogue|introduction|preface)\b/i.test(
      text,
    )
  ) {
    return true;
  }

  const letters = text.replace(/[^A-Za-z]/g, "");

  return (
    letters.length >= 3 &&
    letters === letters.toUpperCase() &&
    text.split(/\s+/).length <= 10
  );
}

export function splitMarkdownIntoParagraphs(
  markdown: string,
): NarrationParagraph[] {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n\s*\n/);
  const paragraphs: Omit<NarrationParagraph, "index">[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();

    if (!block) {
      continue;
    }

    const lines = block.split("\n");
    const lastLine = lines[lines.length - 1]?.trim() ?? "";
    const textLine = lines[lines.length - 2]?.trim() ?? "";

    // Setext headings, where the underline follows the title.
    if (lines.length >= 2 && textLine && /^(=+|-{2,})$/.test(lastLine)) {
      if (lines.length > 2) {
        pushParagraph(paragraphs, cleanBlock(lines.slice(0, -2).join("\n")));
      }

      pushParagraph(
        paragraphs,
        cleanBlock(textLine),
        lastLine.startsWith("=") ? 1 : 2,
      );
      continue;
    }

    if (HORIZONTAL_RULE.test(block)) {
      continue;
    }

    let buffer: string[] = [];
    const flush = () => {
      if (buffer.length > 0) {
        pushParagraph(paragraphs, cleanBlock(buffer.join("\n")));
        buffer = [];
      }
    };

    for (const line of lines) {
      const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);

      if (headingMatch) {
        flush();
        pushParagraph(
          paragraphs,
          cleanBlock(headingMatch[2]),
          headingMatch[1].length,
        );
        continue;
      }

      if (LIST_ITEM.test(line)) {
        flush();
        pushParagraph(
          paragraphs,
          stripInlineMarkdown(line.replace(LIST_ITEM, "")),
        );
        continue;
      }

      buffer.push(line);
    }

    flush();
  }

  if (!paragraphs.some((paragraph) => paragraph.headingLevel)) {
    for (const paragraph of paragraphs) {
      if (looksLikePlainHeading(paragraph.text)) {
        paragraph.headingLevel = 2;
      }
    }
  }

  return paragraphs.map((paragraph, position) => ({
    index: position + 1,
    ...paragraph,
  }));
}
