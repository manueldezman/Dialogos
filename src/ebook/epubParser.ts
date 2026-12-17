import { strFromU8 } from "fflate";

import { decodeHtmlEntities, htmlToMarkdown } from "./htmlToMarkdown";

export type EpubChapterFile = {
  path: string;
  html: string;
};

export type ParsedEpub = {
  title: string | null;
  chapterTitles: string[];
  cssPaths: string[];
  chapters: EpubChapterFile[];
  markdown: string;
  readerHtml: string;
};

function attr(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"),
  );

  return match ? (match[2] ?? match[3] ?? "") : "";
}

function dirname(path: string) {
  const index = path.lastIndexOf("/");
  return index >= 0 ? path.slice(0, index) : "";
}

function plainText(html: string) {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function encodePath(segments: string[]) {
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function resolvePath(baseDir: string, reference: string) {
  if (/^(https?:|data:|mailto:|\/\/)/i.test(reference)) {
    return reference;
  }

  const hashIndex = reference.indexOf("#");
  const pathPart = hashIndex >= 0 ? reference.slice(0, hashIndex) : reference;
  const hash = hashIndex >= 0 ? reference.slice(hashIndex) : "";

  if (!pathPart) {
    return reference;
  }

  const stack = baseDir.split("/").filter(Boolean);

  for (const part of pathPart.split("/")) {
    if (!part || part === ".") {
      continue;
    }

    if (part === "..") {
      stack.pop();
      continue;
    }

    let decoded = part;

    try {
      decoded = decodeURIComponent(part);
    } catch {
      // Keep the raw name when it is not valid percent encoding.
    }

    stack.push(decoded);
  }

  return encodePath(stack) + hash;
}

export function lookupEntry(entries: Record<string, Uint8Array>, path: string) {
  if (entries[path]) {
    return entries[path];
  }

  const decoded = path
    .split("/")
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join("/");

  return entries[decoded];
}

function rewriteReferences(html: string, baseDir: string) {
  return html
    .replace(
      /\b(src|href|poster|xlink:href)\s*=\s*"([^"]*)"/gi,
      (_match, name: string, value: string) =>
        `${name}="${resolvePath(baseDir, value)}"`,
    )
    .replace(
      /\b(src|href|poster|xlink:href)\s*=\s*'([^']*)'/gi,
      (_match, name: string, value: string) =>
        `${name}='${resolvePath(baseDir, value)}'`,
    )
    .replace(
      /url\((\s*['"]?)([^'")]+)(['"]?\s*)\)/gi,
      (_match, open: string, value: string, close: string) =>
        `url(${open}${resolvePath(baseDir, value)}${close})`,
    );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildReaderHtml({
  title,
  chapters,
  cssPaths,
}: {
  title: string;
  chapters: EpubChapterFile[];
  cssPaths: string[];
}) {
  const links = cssPaths
    .map((path) => `<link rel="stylesheet" href="${path}" />`)
    .join("\n");
  const body = chapters
    .map((chapter, index) => {
      const bodyMatch = chapter.html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      const inner = bodyMatch ? bodyMatch[1] : chapter.html;
      const rewritten = rewriteReferences(inner, dirname(chapter.path));

      return `<section class="dialogos-chapter" id="chapter-${index + 1}">${rewritten}</section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <title>${escapeHtml(title)}</title>
    ${links}
    <style>
      html, body {
        margin: 0;
        padding: 0;
        height: 100%;
        overflow: hidden;
      }
      #dialogos-viewport {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        overflow: hidden;
        background: #F4F0E6;
        touch-action: pan-y;
      }
      #dialogos-book {
        height: 100%;
        box-sizing: border-box;
        padding: 28px 26px;
        column-width: calc(100vw - 52px);
        column-gap: 52px;
        column-fill: auto;
        background: #F4F0E6;
        color: #0E0E0C;
        will-change: transform;
      }
      #dialogos-book img {
        max-width: 100%;
      }
      #dialogos-flip {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: none;
        perspective: 1600px;
        perspective-origin: 50% 50%;
      }
      .dialogos-sheet {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        overflow: hidden;
        background: #F4F0E6;
        transform-origin: left center;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        box-shadow: 0 30px 60px -28px rgba(0, 0, 0, 0.85);
        will-change: transform;
      }
      .dialogos-sheet-inner {
        position: absolute;
        top: 0;
        left: 0;
        height: 100%;
      }
      .dialogos-shade {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        opacity: 0;
        background: linear-gradient(
          90deg,
          rgba(0, 0, 0, 0.35),
          rgba(0, 0, 0, 0) 45%,
          rgba(255, 255, 255, 0.18)
        );
      }
    </style>
  </head>
  <body>
    <div id="dialogos-viewport">
      <div id="dialogos-book">${body}</div>
    </div>
    <div id="dialogos-flip"></div>
    <script>
      (function () {
        var viewport = document.getElementById("dialogos-viewport");
        var book = document.getElementById("dialogos-book");
        var flipLayer = document.getElementById("dialogos-flip");
        var pageIndex = 0;
        var pageCount = 1;
        var turning = false;
        var touchStart = null;

        function pageStep() {
          return window.innerWidth || 1;
        }

        function applyTransform(animate) {
          book.style.transition = animate
            ? "transform 380ms cubic-bezier(.32,.72,0,1)"
            : "none";
          book.style.transform =
            "translateX(" + -pageIndex * pageStep() + "px)";
        }

        function measure() {
          var width = pageStep();
          var totalWidth = book.scrollWidth * (book.style.zoom ? Number(book.style.zoom) : 1);
          pageCount = Math.max(1, Math.round(totalWidth / width));

          if (pageIndex > pageCount - 1) {
            pageIndex = pageCount - 1;
            applyTransform(false);
          }
        }

        function makeSheet(page, height) {
          var sheet = document.createElement("div");
          sheet.className = "dialogos-sheet";
          var inner = book.cloneNode(true);
          inner.id = "";
          inner.style.position = "absolute";
          inner.style.top = "0";
          inner.style.left = "0";
          inner.style.width = pageStep() + "px";
          inner.style.height = "100%";
          inner.style.transition = "none";
          inner.style.transform =
            "translateX(" + -page * pageStep() + "px)";
          sheet.appendChild(inner);
          var shade = document.createElement("div");
          shade.className = "dialogos-shade";
          sheet.appendChild(shade);
          flipLayer.appendChild(sheet);
          return { sheet: sheet, shade: shade };
        }

        function finishTurn() {
          turning = false;
          flipLayer.textContent = "";
          applyTransform(false);
        }

        function turnPage(direction) {
          if (turning) {
            return;
          }

          var target = pageIndex + direction;

          if (target < 0 || target > pageCount - 1) {
            return;
          }

          turning = true;
          var forward = direction > 0;
          var parts = makeSheet(forward ? pageIndex : target, 0);
          var sheet = parts.sheet;
          var shade = parts.shade;

          if (forward) {
            pageIndex = target;
            applyTransform(false);
            sheet.style.transform = "rotateY(0deg)";
            shade.style.opacity = "0.15";
            requestAnimationFrame(function () {
              sheet.style.transition =
                "transform 640ms cubic-bezier(.55,.05,.3,1)";
              sheet.style.transform = "rotateY(-180deg)";
              shade.style.transition = "opacity 640ms ease";
              shade.style.opacity = "0";
            });
          } else {
            applyTransform(false);
            sheet.style.transform = "rotateY(-180deg)";
            shade.style.opacity = "0";
            requestAnimationFrame(function () {
              sheet.style.transition =
                "transform 640ms cubic-bezier(.55,.05,.3,1)";
              sheet.style.transform = "rotateY(0deg)";
              shade.style.transition = "opacity 640ms ease";
              shade.style.opacity = "0.15";
            });
          }

          setTimeout(function () {
            if (!forward) {
              pageIndex = target;
            }

            finishTurn();
          }, 660);
        }

        viewport.addEventListener(
          "touchstart",
          function (event) {
            var touch = event.touches[0];
            touchStart = touch ? { x: touch.clientX, y: touch.clientY } : null;
          },
          { passive: true }
        );

        viewport.addEventListener(
          "touchend",
          function (event) {
            if (!touchStart) {
              return;
            }

            var touch = event.changedTouches[0];
            var dx = touch ? touch.clientX - touchStart.x : 0;
            var dy = touch ? touch.clientY - touchStart.y : 0;
            touchStart = null;

            if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) {
              return;
            }

            turnPage(dx < 0 ? 1 : -1);
          },
          { passive: true }
        );

        function handle(event) {
          try {
            var data =
              typeof event.data === "string"
                ? JSON.parse(event.data)
                : event.data;

            if (data.type === "go-to-chapter") {
              var target = document.getElementById("chapter-" + data.index);

              if (target) {
                var rect = target.getBoundingClientRect();
                var page = Math.round(
                  (rect.left + pageIndex * pageStep()) / pageStep()
                );
                pageIndex = Math.max(0, Math.min(pageCount - 1, page));
                applyTransform(false);
              }
            } else if (data.type === "set-font-scale") {
              book.style.zoom = String(data.scale);
              measure();
              pageIndex = 0;
              applyTransform(false);
            }
          } catch (error) {
            // Ignore malformed messages.
          }
        }

        window.addEventListener("message", handle);
        document.addEventListener("message", handle);

        measure();
        applyTransform(false);
        setTimeout(measure, 400);

        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: "ready" })
          );
        }
      })();
    </script>
  </body>
</html>`;
}

export function parseEpub(entries: Record<string, Uint8Array>): ParsedEpub {
  const containerEntry = entries["META-INF/container.xml"];

  if (!containerEntry) {
    throw new Error("This EPUB is missing its container file.");
  }

  const container = strFromU8(containerEntry);
  const rootfileTag = container.match(/<rootfile\b[^>]*>/i);
  const opfPath = rootfileTag ? attr(rootfileTag[0], "full-path") : "";
  const opfEntry = opfPath ? lookupEntry(entries, opfPath) : undefined;

  if (!opfPath || !opfEntry) {
    throw new Error("This EPUB is missing its package file.");
  }

  const opf = strFromU8(opfEntry);
  const opfDir = dirname(opfPath);
  const titleMatch = opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
  const title = titleMatch ? plainText(titleMatch[1]) || null : null;
  const manifest = new Map<string, { href: string; mediaType: string }>();

  for (const tag of opf.match(/<item\b[^>]*>/gi) ?? []) {
    const id = attr(tag, "id");
    const href = attr(tag, "href");

    if (id && href) {
      manifest.set(id, { href, mediaType: attr(tag, "media-type") });
    }
  }

  const spineIds = (opf.match(/<itemref\b[^>]*>/gi) ?? [])
    .map((tag) => attr(tag, "idref"))
    .filter(Boolean);
  const chapterPaths = spineIds
    .map((id) => manifest.get(id))
    .filter((item): item is { href: string; mediaType: string } =>
      Boolean(item),
    )
    .filter(
      (item) =>
        /html|xhtml/i.test(item.mediaType) || /\.x?html?$/i.test(item.href),
    )
    .map((item) => resolvePath(opfDir, item.href));
  const chapters: EpubChapterFile[] = chapterPaths
    .map((path) => {
      const entry = lookupEntry(entries, path);

      return { path, html: entry ? strFromU8(entry) : "" };
    })
    .filter((chapter) => chapter.html.trim().length > 0);

  if (chapters.length === 0) {
    throw new Error("This EPUB has no readable chapters.");
  }

  const cssPaths = [...manifest.values()]
    .filter(
      (item) => item.mediaType === "text/css" || /\.css$/i.test(item.href),
    )
    .map((item) => resolvePath(opfDir, item.href));
  const chapterTitles = chapters.map((chapter, index) => {
    const match = chapter.html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
    const text = match ? plainText(match[1]) : "";

    return text || `Chapter ${index + 1}`;
  });
  const markdown = `${chapters
    .map((chapter) => htmlToMarkdown(chapter.html))
    .filter(Boolean)
    .join("\n\n")
    .trim()}\n`;

  return {
    title,
    chapterTitles,
    cssPaths,
    chapters,
    markdown,
    readerHtml: buildReaderHtml({
      title: title ?? "EPUB",
      chapters,
      cssPaths,
    }),
  };
}
