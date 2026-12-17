import type { NarrationParagraph } from "@/preparation/paragraphs";

export type DocumentChunk = {
  paragraphIndex: number;
  heading: string | null;
  text: string;
};

export function chunkDocument(
  paragraphs: NarrationParagraph[],
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let heading: string | null = null;

  for (const paragraph of paragraphs) {
    if (paragraph.headingLevel) {
      heading = paragraph.text;
    }

    chunks.push({
      paragraphIndex: paragraph.index,
      heading,
      text: paragraph.text,
    });
  }

  return chunks;
}

function countMatches(text: string, term: string) {
  if (!term) {
    return 0;
  }

  return text.split(term).length - 1;
}

export function searchDocument(
  chunks: DocumentChunk[],
  query: string,
  limit = 3,
): DocumentChunk[] {
  const normalizedQuery = query.toLowerCase().trim();
  const terms = normalizedQuery.match(/[a-z0-9]+/g) ?? [];

  if (terms.length === 0) {
    return [];
  }

  const scored = chunks
    .map((chunk) => {
      const text = chunk.text.toLowerCase();
      const heading = chunk.heading?.toLowerCase() ?? "";
      let score = 0;

      for (const term of terms) {
        score += countMatches(text, term);
        score += countMatches(heading, term) * 2;
      }

      if (text.includes(normalizedQuery)) {
        score += 5;
      }

      return { chunk, score };
    })
    .filter((item) => item.score > 0);

  scored.sort((left, right) => right.score - left.score);
  return scored.slice(0, limit).map((item) => item.chunk);
}

export function formatPassages(chunks: DocumentChunk[]): string {
  if (chunks.length === 0) {
    return "No matching passages were found in the document.";
  }

  return chunks
    .map(
      (chunk) =>
        `[Paragraph ${chunk.paragraphIndex}${
          chunk.heading ? `, section ${chunk.heading}` : ""
        }]\n${chunk.text}`,
    )
    .join("\n\n");
}
