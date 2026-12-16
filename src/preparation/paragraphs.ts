export type NarrationParagraph = {
  index: number;
  text: string;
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

function pushParagraph(paragraphs: string[], text: string) {
  const cleaned = text.trim();

  if (!cleaned || OCR_PLACEHOLDER.test(cleaned)) {
    return;
  }

  paragraphs.push(cleaned);
}

export function splitMarkdownIntoParagraphs(
  markdown: string,
): NarrationParagraph[] {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n\s*\n/);
  const paragraphs: string[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();

    if (!block || HORIZONTAL_RULE.test(block)) {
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

  return paragraphs.map((text, position) => ({
    index: position + 1,
    text,
  }));
}
