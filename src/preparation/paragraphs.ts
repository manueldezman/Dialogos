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

export function splitMarkdownIntoParagraphs(
  markdown: string,
): NarrationParagraph[] {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n\s*\n/);
  const paragraphs: Omit<NarrationParagraph, "index">[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();

    if (!block || HORIZONTAL_RULE.test(block)) {
      continue;
    }

    const headingMatch = block.match(/^(#{1,6})\s+(.+)$/);

    if (headingMatch) {
      pushParagraph(
        paragraphs,
        cleanBlock(headingMatch[2]),
        headingMatch[1].length,
      );
      continue;
    }

    const lines = block.split("\n");
    const listLines = lines.filter((line) => LIST_ITEM.test(line));

    if (listLines.length > 0) {
      for (const line of lines) {
        if (!line.trim()) {
          continue;
        }

        if (LIST_ITEM.test(line)) {
          pushParagraph(
            paragraphs,
            stripInlineMarkdown(line.replace(LIST_ITEM, "")),
          );
        } else {
          pushParagraph(paragraphs, cleanBlock(line));
        }
      }
      continue;
    }

    pushParagraph(paragraphs, cleanBlock(block));
  }

  return paragraphs.map((paragraph, position) => ({
    index: position + 1,
    ...paragraph,
  }));
}
