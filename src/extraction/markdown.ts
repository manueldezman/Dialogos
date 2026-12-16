import type { ExtractedLine, ExtractedPage, ExtractionResult } from "./types";

type BlockType = "heading" | "paragraph" | "list";

type MarkdownBlock = {
  type: BlockType;
  text: string;
};

const LIGATURES: [RegExp, string][] = [
  [/\uFB00/g, "ff"],
  [/\uFB01/g, "fi"],
  [/\uFB02/g, "fl"],
  [/\uFB03/g, "ffi"],
  [/\uFB04/g, "ffl"],
  [/\uFB05/g, "st"],
  [/\uFB06/g, "st"],
];

function normalizeLineText(text: string) {
  let value = text.replace(/\u00A0/g, " ");

  for (const [pattern, replacement] of LIGATURES) {
    value = value.replace(pattern, replacement);
  }

  return value.replace(/\s+/g, " ").trim();
}

function median(values: number[]) {
  if (values.length === 0) {
    return 12;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}

function detectHeadingLevel(
  text: string,
  fontSize: number | undefined,
  bodyFontSize: number,
  isOcr: boolean,
): number {
  if (!text) {
    return 0;
  }

  if (!isOcr && fontSize && fontSize > 0) {
    const ratio = fontSize / bodyFontSize;

    if (ratio >= 1.8 && text.length <= 140) {
      return 1;
    }

    if (ratio >= 1.45 && text.length <= 140) {
      return 2;
    }

    if (ratio >= 1.2 && text.length <= 110 && !/[.!?]$/.test(text)) {
      return 3;
    }
  }

  if (
    text.length <= 90 &&
    /^(chapter|part|section|book)\s+(\d+|[ivxlcdm]+|[a-z]+)\b/i.test(text)
  ) {
    return 2;
  }

  const letters = text.replace(/[^A-Za-z]/g, "");

  if (
    letters.length >= 3 &&
    letters.length <= 70 &&
    letters === letters.toUpperCase() &&
    text.split(/\s+/).length <= 12 &&
    !/[.,;:!?]$/.test(text)
  ) {
    return 2;
  }

  return 0;
}

function parseListLine(text: string) {
  const bulletMatch = text.match(/^[-*•●▪◦]\s+(.+)$/);

  if (bulletMatch) {
    return `- ${bulletMatch[1].trim()}`;
  }

  const numberedMatch = text.match(/^(\d+)[.)]\s+(.+)$/);

  if (numberedMatch) {
    return `${numberedMatch[1]}. ${numberedMatch[2].trim()}`;
  }

  return null;
}

function pageLines(page: ExtractedPage) {
  return page.lines
    .map((line) => ({
      ...line,
      text: normalizeLineText(line.text),
    }))
    .filter((line) => line.text.length > 0);
}

function leadingFontSizes(pages: ExtractedPage[]) {
  const sizes: number[] = [];

  for (const page of pages) {
    for (const line of page.lines) {
      if (
        !page.isOcr &&
        !line.isOcr &&
        line.fontSize &&
        line.fontSize > 0 &&
        line.text.trim().length > 0
      ) {
        sizes.push(line.fontSize);
      }
    }
  }

  return sizes;
}

export function convertExtractionToMarkdown(result: ExtractionResult): string {
  const pages = result.pages
    .map((page) => ({ ...page, lines: pageLines(page) }))
    .filter((page) => page.lines.length > 0);

  if (pages.length === 0) {
    return "";
  }

  const bodyFontSize = median(leadingFontSizes(pages));
  const blocks: MarkdownBlock[] = [];
  let paragraph = "";

  function flushParagraph() {
    if (paragraph) {
      blocks.push({ type: "paragraph", text: paragraph });
      paragraph = "";
    }
  }

  function pushHeading(level: number, text: string) {
    flushParagraph();
    blocks.push({ type: "heading", text: `${"#".repeat(level)} ${text}` });
  }

  function pushList(text: string) {
    flushParagraph();
    const lastBlock = blocks[blocks.length - 1];

    if (lastBlock?.type === "list") {
      lastBlock.text = `${lastBlock.text}\n${text}`;
      return;
    }

    blocks.push({ type: "list", text });
  }

  function appendToParagraph(text: string) {
    if (!paragraph) {
      paragraph = text;
      return;
    }

    if (paragraph.endsWith("-") && /^[a-z]/.test(text)) {
      paragraph = `${paragraph.slice(0, -1)}${text}`;
      return;
    }

    paragraph = `${paragraph} ${text}`;
  }

  pages.forEach((page, pageIndex) => {
    if (pageIndex > 0) {
      flushParagraph();
    }

    let previousLine: ExtractedLine | null = null;

    for (const line of page.lines) {
      const text = line.text;

      if (!text) {
        flushParagraph();
        previousLine = null;
        continue;
      }

      const headingLevel = detectHeadingLevel(
        text,
        line.fontSize,
        bodyFontSize,
        page.isOcr || Boolean(line.isOcr),
      );

      if (headingLevel > 0) {
        pushHeading(headingLevel, text);
        previousLine = null;
        continue;
      }

      const listText = parseListLine(text);

      if (listText) {
        pushList(listText);
        previousLine = null;
        continue;
      }

      if (previousLine && paragraph) {
        const samePage = true;
        const currentY = line.y;
        const previousY = previousLine.y;
        const hasPositions =
          samePage &&
          typeof currentY === "number" &&
          typeof previousY === "number";

        if (hasPositions) {
          const fontSize = Math.max(
            previousLine.fontSize ?? bodyFontSize,
            line.fontSize ?? bodyFontSize,
            8,
          );
          const gap = previousY - currentY;

          if (gap > fontSize * 1.85) {
            flushParagraph();
          }
        }
      }

      appendToParagraph(text);
      previousLine = line;
    }

    flushParagraph();
  });

  return `${blocks.map((block) => block.text).join("\n\n").trim()}\n`;
}

export function chooseDocumentTitle(
  metadataTitle: string | null | undefined,
  fileName: string,
) {
  const cleanedTitle = metadataTitle?.replace(/\s+/g, " ").trim();
  const isGenericTitle =
    !cleanedTitle ||
    /^(untitled|document|pdf|scan|microsoft word|download)$/i.test(
      cleanedTitle,
    );

  if (!isGenericTitle) {
    return cleanedTitle.slice(0, 180);
  }

  const fallback = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return (fallback || "Untitled document").slice(0, 180);
}

export function countMarkdownWords(markdown: string) {
  const words = markdown
    .replace(/[#>*_`~-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return words.length;
}
