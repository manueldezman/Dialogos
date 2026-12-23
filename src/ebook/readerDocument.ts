import type { ThemeColors } from "@/theme";

export type ReaderFonts = {
  book: string | null;
  italic: string | null;
  ui: string | null;
};

type BuildReaderDocumentOptions = {
  title: string;
  body: string;
  css: string;
  colors: ThemeColors;
  fonts: ReaderFonts;
};

function fontFaces(fonts: ReaderFonts) {
  return [
    fonts.book
      ? `@font-face { font-family: "Book"; src: url(data:font/ttf;base64,${fonts.book}) format("truetype"); font-weight: 400; font-style: normal; }`
      : "",
    fonts.italic
      ? `@font-face { font-family: "Book"; src: url(data:font/ttf;base64,${fonts.italic}) format("truetype"); font-weight: 400; font-style: italic; }`
      : "",
    fonts.ui
      ? `@font-face { font-family: "UI"; src: url(data:font/ttf;base64,${fonts.ui}) format("truetype"); font-weight: 500; font-style: normal; }`
      : "",
  ].join("\n");
}

const SELECTION_SCRIPT = `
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
        typeof event.data === "string" ? JSON.parse(event.data) : event.data;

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
      } else if (data.type === "select-paragraph") {
        var element = document.getElementById("p-" + data.index);

        if (element) {
          var range = document.createRange();
          range.selectNodeContents(element);
          var activeSelection = window.getSelection();

          if (activeSelection) {
            activeSelection.removeAllRanges();
            activeSelection.addRange(range);
          }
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
`;

export function buildReaderDocument({
  title,
  body,
  css,
  colors,
  fonts,
}: BuildReaderDocumentOptions) {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <title>${title.replace(/</g, "&lt;")}</title>
    <style>
      ${fontFaces(fonts)}
      html, body {
        margin: 0;
        padding: 0;
        -webkit-text-size-adjust: none;
      }
      ::selection {
        background: ${colors.highlight};
      }
      ${css}
    </style>
  </head>
  <body>
    ${body}
    <script>${SELECTION_SCRIPT}</script>
  </body>
</html>`;
}
