import type { NarrationParagraph } from "@/preparation/paragraphs";
import type { ThemeColors } from "@/theme";
import { buildReaderDocument, type ReaderFonts } from "./readerDocument";

type BuildTextReaderOptions = {
  title: string;
  paragraphs: NarrationParagraph[];
  colors: ThemeColors;
  fonts: ReaderFonts;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildTextReaderHtml({
  title,
  paragraphs,
  colors,
  fonts,
}: BuildTextReaderOptions) {
  const body = `<div id="page">
      <div class="running">${escapeHtml(title)}</div>
      ${paragraphs
        .map((paragraph) =>
          paragraph.headingLevel
            ? `<h2 class="chapter" id="p-${paragraph.index}">${escapeHtml(
                paragraph.text,
              )}</h2>`
            : `<p id="p-${paragraph.index}">${escapeHtml(paragraph.text)}</p>`,
        )
        .join("\n")}
    </div>`;

  const css = `
      body {
        background: ${colors.page};
        color: ${colors.body};
        font-family: "Book", Georgia, serif;
        font-size: 16.6px;
        line-height: 1.64;
      }
      #page {
        padding: 20px 66px 40px 30px;
      }
      .running {
        font-family: "UI", system-ui, sans-serif;
        font-weight: 500;
        font-size: 7px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: ${colors.muted};
      }
      .chapter {
        margin: 24px 0 0;
        font-style: italic;
        font-weight: 500;
        font-size: 27px;
        line-height: 1.15;
        letter-spacing: -0.02em;
        color: ${colors.title};
      }
      p {
        margin: 15px 0 0;
      }
  `;

  return buildReaderDocument({ title, body, css, colors, fonts });
}
