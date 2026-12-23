import type { NarrationParagraph } from "@/preparation/paragraphs";
import type { ThemeColors } from "@/theme";

type BuildTextReaderOptions = {
  title: string;
  paragraphs: NarrationParagraph[];
  colors: ThemeColors;
  fonts: {
    book: string | null;
    italic: string | null;
    ui: string | null;
  };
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
  const fontFace = [
    fonts.book
      ? `@font-face { font-family: "Book"; src: url(data:font/ttf;base64,${fonts.book}) format("truetype"); font-weight: 400; font-style: normal; }`
      : "",
    fonts.italic
      ? `@font-face { font-family: "Book"; src: url(data:font/ttf;base64,${fonts.italic}) format("truetype"); font-weight: 400; font-style: italic; }`
      : "",
    fonts.ui
      ? `@font-face { font-family: "UI"; src: url(data:font/ttf;base64,${fonts.ui}) format("truetype"); font-weight: 600; font-style: normal; }`
      : "",
  ].join("\n");
  const body = paragraphs
    .map((paragraph) =>
      paragraph.headingLevel
        ? `<h2 class="chapter" id="p-${paragraph.index}">${escapeHtml(
            paragraph.text,
          )}</h2>`
        : `<p id="p-${paragraph.index}">${escapeHtml(paragraph.text)}</p>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      ${fontFace}
      html, body {
        margin: 0;
        padding: 0;
        background: ${colors.page};
      }
      body {
        color: ${colors.body};
        font-family: "Book", Georgia, serif;
        font-size: 16.6px;
        line-height: 1.64;
        -webkit-text-size-adjust: none;
      }
      #page {
        padding: 20px 66px 40px 30px;
      }
      .running {
        font-family: "UI", system-ui, sans-serif;
        font-size: 7px;
        font-weight: 600;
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
      ::selection {
        background: ${colors.highlight};
      }
    </style>
  </head>
  <body>
    <div id="page">
      <div class="running">${escapeHtml(title)}</div>
      ${body}
    </div>
    <script>
      (function () {
        var timer = null;

        function post(message) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function reportSelection() {
          var selection = window.getSelection();

          if (!selection || selection.rangeCount === 0) {
            return;
          }

          var text = String(selection).replace(/\\s+/g, " ").trim();

          if (!text) {
            return;
          }

          var range = selection.getRangeAt(0);
          var rects = [];
          var clientRects = range.getClientRects();

          for (var index = 0; index < clientRects.length; index += 1) {
            var rect = clientRects[index];

            if (rect.width < 1 || rect.height < 1) {
              continue;
            }

            rects.push({
              x: rect.left,
              y: rect.top,
              width: rect.width,
              height: rect.height,
            });
          }

          post({ type: "selection", text: text, page: 0, rects: rects });
        }

        document.addEventListener("selectionchange", function () {
          if (timer) {
            clearTimeout(timer);
          }

          timer = setTimeout(function () {
            timer = null;
            reportSelection();
          }, 320);
        });

        function handle(event) {
          try {
            var data =
              typeof event.data === "string"
                ? JSON.parse(event.data)
                : event.data;

            if (data.type === "clear-selection") {
              var selection = window.getSelection();

              if (selection && selection.removeAllRanges) {
                selection.removeAllRanges();
              }
            } else if (data.type === "go-to-paragraph") {
              var target = document.getElementById("p-" + data.index);

              if (target) {
                target.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }
          } catch (error) {
            // Ignore malformed messages.
          }
        }

        window.addEventListener("message", handle);
        document.addEventListener("message", handle);
        post({ type: "ready" });
      })();
    </script>
  </body>
</html>`;
}
