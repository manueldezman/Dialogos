import type { ThemeColors } from "@/theme";
import { buildReaderDocument, type ReaderFonts } from "./readerDocument";

type TranscriptLine = {
  text: string;
};

type BuildTranscriptOptions = {
  title: string;
  lines: TranscriptLine[];
  activeLine: number;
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

export function buildTranscriptHtml({
  title,
  lines,
  activeLine,
  colors,
  fonts,
}: BuildTranscriptOptions) {
  const body = `<div id="page">
      ${lines
        .map(
          (line, index) =>
            `<p id="p-${index + 1}" class="line${
              index === activeLine ? " active" : ""
            }">${escapeHtml(line.text)}</p>`,
        )
        .join("\n")}
    </div>`;

  const css = `
      html, body {
        background: transparent;
      }
      body {
        color: ${colors.ink};
        font-family: "UI", system-ui, sans-serif;
        font-weight: 500;
        font-size: 30px;
        line-height: 39px;
      }
      #page {
        padding: 8px 20px 40px;
      }
      .line {
        margin: 0 0 30px;
      }
      .line.active {
        background: ${colors.highlight};
      }
  `;

  return buildReaderDocument({ title, body, css, colors, fonts });
}
