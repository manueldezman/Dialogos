import type { PdfEngineAssets } from "./pdfEngine";

export function buildPdfViewerHtml({ script, workerBase64 }: PdfEngineAssets) {
  const safeScript = script.replace(/<\/script/gi, "<\\/script");

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Dialogos PDF viewer</title>
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: #0B1410;
      }
      body {
        font-family: sans-serif;
        color: #EDE8D8;
      }
      #viewer {
        width: 100%;
        max-width: 920px;
        margin: 0 auto;
        padding: 12px 12px 32px;
        box-sizing: border-box;
      }
      .page {
        position: relative;
        width: 100%;
        margin: 0 0 12px;
        background: #FFFDF8;
        box-shadow: 0 1px 5px rgba(32, 28, 22, 0.18);
        overflow: hidden;
      }
      .page canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
      .page-error {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        padding: 24px;
        text-align: center;
        font-size: 14px;
        color: #D9A0A0;
      }
      .textLayer {
        position: absolute;
        inset: 0;
        overflow: hidden;
        line-height: 1;
        text-size-adjust: none;
        forced-color-adjust: none;
        transform-origin: 0 0;
        z-index: 2;
      }
      .textLayer span,
      .textLayer br {
        position: absolute;
        white-space: pre;
        color: transparent;
        cursor: text;
        transform-origin: 0% 0%;
      }
      .textLayer ::selection {
        background: rgba(201, 242, 74, 0.42);
      }
      .focus-hole {
        position: absolute;
        z-index: 1;
        pointer-events: none;
        box-shadow: 0 0 0 9999px rgba(14, 14, 12, 0.62);
        border-radius: 2px;
      }
      #status {
        position: fixed;
        inset: 0;
        z-index: 10;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        box-sizing: border-box;
        padding: 28px;
        text-align: center;
        background: #0B1410;
        color: #8CA396;
        font-size: 15px;
        line-height: 23px;
      }
      #status.hidden {
        display: none;
      }
      #status.error .spinner {
        display: none;
      }
      #status.error {
        color: #D9A0A0;
      }
      .spinner {
        width: 34px;
        height: 34px;
        border: 3px solid #22332A;
        border-top-color: #C9F24A;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    </style>
  </head>
  <body>
    <div id="status">
      <div class="spinner"></div>
      <div id="status-text">Opening PDF</div>
    </div>
    <div id="viewer"></div>
    <script>${safeScript}</script>
    <script>
      (function () {
        var workerBase64 = "${workerBase64}";
        var workerUrl = null;
        var currentPdf = null;
        var observer = null;
        var firstPageRendered = false;

        function post(message) {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function statusElement() {
          return document.getElementById("status");
        }

        function statusTextElement() {
          return document.getElementById("status-text");
        }

        function showStatus(message, isError) {
          var status = statusElement();
          var text = statusTextElement();

          if (text) {
            text.textContent = message;
          }

          if (status) {
            status.classList.remove("hidden");
            if (isError) {
              status.classList.add("error");
            } else {
              status.classList.remove("error");
            }
          }
        }

        function hideStatus() {
          var status = statusElement();
          if (status) {
            status.classList.add("hidden");
          }
        }

        function fail(message) {
          showStatus(message, true);
          post({ type: "error", message: message });
        }

        function friendlyError(error) {
          var name = error && error.name ? error.name : "";
          var message =
            error && error.message
              ? error.message
              : String(error || "Unknown error");

          if (name === "PasswordException" || /password/i.test(message)) {
            return "This PDF is password protected. Remove the password and try again.";
          }

          if (name === "InvalidPDFException" || /invalid pdf/i.test(message)) {
            return "Dialogos cannot open this PDF. Delete it and import it again.";
          }

          return "Dialogos could not open this PDF. " + message;
        }

        function base64ToBytes(base64) {
          var binary = atob(base64);
          var bytes = new Uint8Array(binary.length);

          for (var index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
          }

          return bytes;
        }

        function getWorkerUrl() {
          if (workerUrl) {
            return workerUrl;
          }

          var binary = atob(workerBase64);
          var bytes = new Uint8Array(binary.length);

          for (var index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
          }

          var blob = new Blob([bytes], { type: "application/javascript" });
          workerUrl = URL.createObjectURL(blob);
          return workerUrl;
        }

        function renderPage(pdf, pageElement) {
          if (
            !pageElement ||
            pageElement.dataset.rendered === "true" ||
            pageElement.dataset.rendering === "true"
          ) {
            return;
          }

          pageElement.dataset.rendering = "true";
          var pageNumber = Number(pageElement.dataset.page);
          var page = null;

          pdf
            .getPage(pageNumber)
            .then(function (loadedPage) {
              page = loadedPage;
              var baseViewport = page.getViewport({ scale: 1 });
              pageElement.style.aspectRatio =
                baseViewport.width + " / " + baseViewport.height;

              var cssWidth =
                pageElement.clientWidth ||
                document.documentElement.clientWidth ||
                320;
              var outputScale = Math.min(window.devicePixelRatio || 1, 2);
              var viewport = page.getViewport({
                scale: (cssWidth / baseViewport.width) * outputScale,
              });
              var canvas = document.createElement("canvas");
              canvas.width = Math.max(1, Math.floor(viewport.width));
              canvas.height = Math.max(1, Math.floor(viewport.height));
              canvas.style.width = "100%";
              canvas.style.height = "100%";

              var context = canvas.getContext("2d", { alpha: false });
              context.fillStyle = "#ffffff";
              context.fillRect(0, 0, canvas.width, canvas.height);

              var cssViewport = page.getViewport({
                scale: cssWidth / baseViewport.width,
              });

              return page
                .render({ canvasContext: context, viewport: viewport })
                .promise.then(function () {
                  return page.getTextContent().then(function (textContent) {
                    pageElement.textContent = "";
                    pageElement.appendChild(canvas);
                    var textLayer = document.createElement("div");
                    textLayer.className = "textLayer";
                    pageElement.appendChild(textLayer);
                    return window.pdfjsLib
                      .renderTextLayer({
                        textContentSource: textContent,
                        container: textLayer,
                        viewport: cssViewport,
                        textDivs: [],
                      })
                      .promise.catch(function () {
                        // The page stays readable without the text layer.
                      });
                  });
                })
                .then(function () {
                  pageElement.dataset.rendered = "true";
                  pageElement.dataset.rendering = "false";
                  page.cleanup();
                  post({
                    type: "rendered",
                    page: pageNumber,
                    totalPages: pdf.numPages,
                  });

                  if (!firstPageRendered) {
                    firstPageRendered = true;
                    hideStatus();
                  }
                });
            })
            .catch(function (error) {
              pageElement.dataset.rendering = "false";
              pageElement.textContent = "";
              var message = document.createElement("div");
              message.className = "page-error";
              message.textContent =
                "Could not show page " + pageNumber + ".";
              pageElement.appendChild(message);
              post({
                type: "page_error",
                page: pageNumber,
                message: friendlyError(error),
              });
            });
        }

        function setupPageObserver(pdf) {
          if (observer) {
            observer.disconnect();
          }

          observer = new IntersectionObserver(
            function (entries) {
              for (var index = 0; index < entries.length; index += 1) {
                var entry = entries[index];

                if (entry.isIntersecting) {
                  observer.unobserve(entry.target);
                  renderPage(pdf, entry.target);
                }
              }
            },
            { root: null, rootMargin: "800px 0px" }
          );

          var pages = document.querySelectorAll(".page");

          for (var index = 0; index < pages.length; index += 1) {
            observer.observe(pages[index]);
          }
        }

        function resolveDestination(pdf, destination) {
          return Promise.resolve(
            typeof destination === "string"
              ? pdf.getDestination(destination)
              : destination
          )
            .then(function (resolved) {
              if (!resolved || !resolved.length) {
                return 0;
              }

              return pdf.getPageIndex(resolved[0]).then(function (index) {
                return index + 1;
              });
            })
            .catch(function () {
              return 0;
            });
        }

        function sendOutline(pdf) {
          pdf
            .getOutline()
            .then(function (outline) {
              if (!outline || !outline.length) {
                post({ type: "outline", items: [] });
                return;
              }

              var items = [];

              function walk(entries, level) {
                return entries.reduce(function (chain, entry) {
                  return chain.then(function () {
                    return resolveDestination(pdf, entry.dest).then(
                      function (pageNumber) {
                        if (entry.title && pageNumber > 0) {
                          items.push({
                            title: String(entry.title).slice(0, 200),
                            page: pageNumber,
                            level: level,
                          });
                        }

                        if (entry.items && entry.items.length) {
                          return walk(entry.items, level + 1);
                        }
                      }
                    );
                  });
                }, Promise.resolve());
              }

              walk(outline, 1).then(function () {
                post({ type: "outline", items: items });
              });
            })
            .catch(function () {
              post({ type: "outline", items: [] });
            });
        }

        var selectionTimer = null;
        var focusHole = null;
        var lastReportedPage = 0;
        var pageReportFrame = null;

        function reportVisiblePage() {
          if (pageReportFrame) {
            return;
          }

          pageReportFrame = requestAnimationFrame(function () {
            pageReportFrame = null;
            var pages = document.querySelectorAll(".page");
            var bestPage = 0;
            var bestDistance = Infinity;

            for (var index = 0; index < pages.length; index += 1) {
              var rect = pages[index].getBoundingClientRect();
              var distance = Math.abs(rect.top - 8);

              if (distance < bestDistance) {
                bestDistance = distance;
                bestPage = Number(pages[index].dataset.page);
              }
            }

            if (bestPage && bestPage !== lastReportedPage) {
              lastReportedPage = bestPage;
              post({
                type: "page",
                page: bestPage,
                totalPages: pages.length,
              });
            }
          });
        }

        window.addEventListener("scroll", reportVisiblePage, { passive: true });

        function clearFocusHole() {
          if (focusHole && focusHole.parentNode) {
            focusHole.parentNode.removeChild(focusHole);
          }

          focusHole = null;
        }

        function applyFocus(pageNumber, rects) {
          clearFocusHole();

          if (!rects || !rects.length) {
            return;
          }

          var pageElement = document.querySelector(
            '.page[data-page="' + pageNumber + '"]'
          );

          if (!pageElement) {
            return;
          }

          var left = Infinity;
          var top = Infinity;
          var right = 0;
          var bottom = 0;

          for (var index = 0; index < rects.length; index += 1) {
            var rect = rects[index];
            left = Math.min(left, rect.x);
            top = Math.min(top, rect.y);
            right = Math.max(right, rect.x + rect.width);
            bottom = Math.max(bottom, rect.y + rect.height);
          }

          focusHole = document.createElement("div");
          focusHole.className = "focus-hole";
          focusHole.style.left = left + "px";
          focusHole.style.top = top + "px";
          focusHole.style.width = Math.max(1, right - left) + "px";
          focusHole.style.height = Math.max(1, bottom - top) + "px";
          pageElement.appendChild(focusHole);
        }

        function handleSelectionChange() {
          if (selectionTimer) {
            clearTimeout(selectionTimer);
          }

          selectionTimer = setTimeout(function () {
            selectionTimer = null;
            var selection = window.getSelection();

            if (!selection || selection.rangeCount === 0) {
              return;
            }

            var text = String(selection).replace(/\s+/g, " ").trim();

            if (!text) {
              return;
            }

            var range = selection.getRangeAt(0);
            var node = range.startContainer;
            var element = node.nodeType === 3 ? node.parentElement : node;
            var pageElement =
              element && element.closest ? element.closest(".page") : null;
            var pageNumber = pageElement
              ? Number(pageElement.dataset.page)
              : 0;
            var rects = [];

            if (pageElement) {
              var pageRect = pageElement.getBoundingClientRect();
              var clientRects = range.getClientRects();

              for (var index = 0; index < clientRects.length; index += 1) {
                var rect = clientRects[index];

                if (rect.width < 1 || rect.height < 1) {
                  continue;
                }

                rects.push({
                  x: rect.left - pageRect.left,
                  y: rect.top - pageRect.top,
                  width: rect.width,
                  height: rect.height,
                });
              }
            }

            post({
              type: "selection",
              text: text,
              page: pageNumber,
              rects: rects,
            });
          }, 350);
        }

        document.addEventListener("selectionchange", handleSelectionChange);

        function openPdf(base64) {
          if (currentPdf && currentPdf.destroy) {
            currentPdf.destroy();
          }

          currentPdf = null;
          firstPageRendered = false;
          var viewer = document.getElementById("viewer");
          viewer.textContent = "";
          showStatus("Opening PDF", false);

          if (!window.pdfjsLib) {
            fail("The PDF viewer files could not start.");
            return;
          }

          window.pdfjsLib.GlobalWorkerOptions.workerSrc = getWorkerUrl();
          var loadingTask = window.pdfjsLib.getDocument({
            data: base64ToBytes(base64),
            isEvalSupported: false,
            useWorkerFetch: false,
          });

          loadingTask.promise
            .then(function (pdf) {
              currentPdf = pdf;
              post({ type: "loaded", totalPages: pdf.numPages });

              for (var pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
                var pageElement = document.createElement("div");
                pageElement.className = "page";
                pageElement.dataset.page = String(pageNumber);
                pageElement.style.aspectRatio = "1 / 1.414";
                viewer.appendChild(pageElement);
              }

              setupPageObserver(pdf);
              sendOutline(pdf);
              reportVisiblePage();
            })
            .catch(function (error) {
              fail(friendlyError(error));
            });
        }

        function handleMessage(event) {
          try {
            var data =
              typeof event.data === "string"
                ? JSON.parse(event.data)
                : event.data;

            if (data && data.type === "open" && typeof data.base64 === "string") {
              openPdf(data.base64);
            } else if (
              data &&
              data.type === "go-to-page" &&
              typeof data.page === "number"
            ) {
              var target = document.querySelector(
                '.page[data-page="' + data.page + '"]'
              );

              if (target) {
                target.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }
            } else if (data && data.type === "focus") {
              applyFocus(data.page, data.rects);
            } else if (data && data.type === "unfocus") {
              clearFocusHole();
            } else if (data && data.type === "clear-selection") {
              var activeSelection = window.getSelection();

              if (activeSelection && activeSelection.removeAllRanges) {
                activeSelection.removeAllRanges();
              }
            }
          } catch (error) {
            fail(
              "Dialogos could not open this PDF. " +
                String(error && error.message ? error.message : error)
            );
          }
        }

        window.addEventListener("message", handleMessage);
        document.addEventListener("message", handleMessage);
        window.addEventListener("error", function (event) {
          if (event && event.message) {
            fail("PDF viewer error. " + event.message);
          }
        });
        post({ type: "ready" });
      })();
    </script>
  </body>
</html>`;
}
