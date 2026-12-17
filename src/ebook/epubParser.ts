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

export function lookupEntry(
  entries: Record<string, Uint8Array>,
  path: string,
) {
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
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    ${links}
  </head>
  <body>
    ${body}
    <script>
      (function () {
        function handle(event) {
          try {
            var data =
              typeof event.data === "string"
                ? JSON.parse(event.data)
                : event.data;

            if (data.type === "go-to-chapter") {
              var target = document.getElementById("chapter-" + data.index);

              if (target) {
                target.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            } else if (data.type === "set-font-scale") {
              document.body.style.zoom = String(data.scale);
            }
          } catch (error) {
            // Ignore malformed messages.
          }
        }

        window.addEventListener("message", handle);
        document.addEventListener("message", handle);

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

export function parseEpub(
  entries: Record<string, Uint8Array>,
): ParsedEpub {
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
    .filter(
      (item): item is { href: string; mediaType: string } => Boolean(item),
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
