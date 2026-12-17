import type { NarrationParagraph } from "./paragraphs";

export type DocumentSection = {
  title: string;
  level: number;
  paragraphIndex: number;
};

export function documentSections(
  paragraphs: NarrationParagraph[],
): DocumentSection[] {
  const sections: DocumentSection[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.headingLevel) {
      sections.push({
        title: paragraph.text,
        level: paragraph.headingLevel,
        paragraphIndex: paragraph.index,
      });
    }
  }

  return sections;
}
