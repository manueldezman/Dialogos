export const EXTRACTION_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <title>Dialogos PDF extraction</title>
  </head>
  <body>
    <script src="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"></script>
    <script>
      (function () {
        var sentReady = false;

        function post(message) {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        function fail(message) {
          post({ type: "error", message: message });
        }

        if (!window.pdfjsLib) {
          fail("The PDF extraction tool could not load. Connect to the internet and try again.");
          return;
        }

        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";

        function normalizeSpace(value) {
          return (value || "").replace(/\\s+/g, " ").trim();
        }

        function buildLines(textContent) {
          var items = (textContent && textContent.items) || [];
          var lines = [];
          var current = null;
          var lastEndX = null;
          var lastY = null;

          function pushCurrent() {
            if (!current) {
              return;
            }

            var text = normalizeSpace(current.text);

            if (text) {
              lines.push({
                text: text,
                fontSize: Math.round(current.fontSize * 100) / 100,
                y: Math.round(current.y * 100) / 100,
              });
            }

            current = null;
            lastEndX = null;
            lastY = null;
          }

          for (var index = 0; index < items.length; index += 1) {
            var item = items[index];

            if (!item || typeof item.str !== "string") {
              continue;
            }

            var transform = item.transform || [1, 0, 0, 1, 0, 0];
            var fontSize = Math.max(
              Math.abs(transform[3] || 0),
              Math.abs(item.height || 0),
              1
            );
            var x = transform[4] || 0;
            var y = transform[5] || 0;

            if (!current) {
              current = { text: item.str, fontSize: fontSize, y: y };
              lastEndX = x + (item.width || 0);
              lastY = y;
            } else {
              var sameLine = Math.abs(y - lastY) <= fontSize * 0.6;

              if (!sameLine) {
                pushCurrent();
                current = { text: item.str, fontSize: fontSize, y: y };
                lastEndX = x + (item.width || 0);
                lastY = y;
              } else {
                var gap = x - lastEndX;
                var needsSpace =
                  gap > fontSize * 0.18 &&
                  current.text.length > 0 &&
                  !/\\s$/.test(current.text) &&
                  item.str.length > 0 &&
                  !/^\\s/.test(item.str);

                current.text += (needsSpace ? " " : "") + item.str;
                current.fontSize = Math.max(current.fontSize, fontSize);
                lastEndX = x + (item.width || 0);
                lastY = y;
              }
            }

            if (item.hasEOL) {
              pushCurrent();
            }
          }

          pushCurrent();
          return lines;
        }

        function ocrTextToLines(text) {
          var rawLines = (text || "").split(/\\r?\\n/);
          var lines = [];

          for (var index = 0; index < rawLines.length; index += 1) {
            var line = normalizeSpace(rawLines[index]);

            if (!line) {
              if (lines.length > 0 && lines[lines.length - 1].text !== "") {
                lines.push({ text: "", isOcr: true });
              }
              continue;
            }

            lines.push({ text: line, isOcr: true });
          }

          while (lines.length > 0 && lines[lines.length - 1].text === "") {
            lines.pop();
          }

          return lines;
        }

        function renderPageToCanvas(page) {
          var baseViewport = page.getViewport({ scale: 1 });
          var targetWidth = Math.min(1800, Math.max(1200, Math.floor(baseViewport.width * 1.5)));
          var scale = targetWidth / baseViewport.width;
          var viewport = page.getViewport({ scale: scale });
          var canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          var context = canvas.getContext("2d");
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          return page.render({ canvasContext: context, viewport: viewport }).promise.then(function () {
            return canvas;
          });
        }

        function friendlyError(error) {
          var name = error && error.name ? error.name : "";
          var message = error && error.message ? error.message : String(error || "Unknown error");

          if (name === "PasswordException" || /password/i.test(message)) {
            return "This PDF is password protected. Remove the password and try again.";
          }

          if (name === "InvalidPDFException" || /invalid pdf/i.test(message)) {
            return "Dialogos cannot read this PDF. Make sure that the file is a valid PDF.";
          }

          if (/network|fetch|load/i.test(message)) {
            return "The extraction tools could not finish loading. Connect to the internet and try again.";
          }

          return "Extraction failed. The PDF is kept on the phone so you can try again. " + message;
        }

        function extract(data) {
          var base64 = String(data.base64 || "").replace(/^data:application\\/pdf;base64,/, "");
          var binary = atob(base64);
          var bytes = new Uint8Array(binary.length);

          for (var index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
          }

          var title = null;
          var pages = [];
          var ocrPageCount = 0;
          var pdf = null;

          post({
            type: "progress",
            page: 0,
            totalPages: 0,
            message: "Opening PDF",
            percent: 0,
          });

          window.pdfjsLib
            .getDocument({
              data: bytes,
              isEvalSupported: false,
              useWorkerFetch: false,
            })
            .promise.then(function (document) {
              pdf = document;
              return pdf
                .getMetadata()
                .then(function (metadata) {
                  var infoTitle = metadata && metadata.info && metadata.info.Title;
                  title = typeof infoTitle === "string" ? infoTitle : null;
                })
                .catch(function () {
                  title = null;
                })
                .then(function () {
                  var totalPages = pdf.numPages;
                  var sequence = Promise.resolve();

                  for (var pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
                    (function (currentPageNumber) {
                      sequence = sequence.then(function () {
                        return pdf.getPage(currentPageNumber).then(function (page) {
                          var basePercent = ((currentPageNumber - 1) / totalPages) * 100;
                          post({
                            type: "progress",
                            page: currentPageNumber,
                            totalPages: totalPages,
                            message:
                              "Reading page " + currentPageNumber + " of " + totalPages,
                            percent: Math.round(basePercent),
                          });

                          return page.getTextContent().then(function (textContent) {
                            var lines = buildLines(textContent);
                            var readableChars = lines.reduce(function (count, line) {
                              return count + line.text.replace(/\\s/g, "").length;
                            }, 0);
                            var isOcr = readableChars < 24;

                            if (!isOcr) {
                              pages.push({
                                number: currentPageNumber,
                                isOcr: false,
                                lines: lines,
                              });
                              return;
                            }

                            if (!window.Tesseract) {
                              throw new Error(
                                "The OCR tool could not load. Connect to the internet and try again."
                              );
                            }

                            ocrPageCount += 1;
                            var lastLoggedPercent = -1;
                            var lastStatus = "";

                            return renderPageToCanvas(page).then(function (canvas) {
                              return window.Tesseract.recognize(canvas, "eng", {
                                logger: function (log) {
                                  var status = log && log.status ? String(log.status) : "";
                                  var localProgress =
                                    log && typeof log.progress === "number"
                                      ? log.progress
                                      : 0;

                                  if (
                                    status !== "recognizing text" &&
                                    status === lastStatus
                                  ) {
                                    return;
                                  }

                                  var rounded = Math.round(localProgress * 100);
                                  var shouldReport =
                                    status !== lastStatus ||
                                    Math.abs(rounded - lastLoggedPercent) >= 8;

                                  if (!shouldReport) {
                                    return;
                                  }

                                  lastStatus = status;
                                  lastLoggedPercent = rounded;

                                  post({
                                    type: "progress",
                                    page: currentPageNumber,
                                    totalPages: totalPages,
                                    message:
                                      "Running OCR on page " +
                                      currentPageNumber +
                                      " of " +
                                      totalPages,
                                    percent: Math.round(
                                      ((currentPageNumber - 1 + localProgress) /
                                        totalPages) *
                                        100
                                    ),
                                  });
                                },
                              });
                            }).then(function (ocrResult) {
                              var ocrText = ocrResult && ocrResult.data ? ocrResult.data.text : "";
                              var ocrLines = ocrTextToLines(ocrText);
                              var hasOcrText = ocrLines.some(function (line) {
                                return line.text.length > 0;
                              });
                              var pageLines = hasOcrText
                                ? ocrLines
                                : [
                                    {
                                      text: "[No readable text found on page " + currentPageNumber + "]",
                                      isOcr: true,
                                    },
                                  ];

                              pages.push({
                                number: currentPageNumber,
                                isOcr: true,
                                lines: pageLines,
                              });
                            });
                          }).then(function () {
                            page.cleanup();
                            post({
                              type: "progress",
                              page: currentPageNumber,
                              totalPages: totalPages,
                              message:
                                "Finished page " + currentPageNumber + " of " + totalPages,
                              percent: Math.round(
                                (currentPageNumber / totalPages) * 100
                              ),
                            });
                          });
                        });
                      });
                    })(pageNumber);
                  }

                  return sequence.then(function () {
                    return {
                      metadataTitle: title,
                      pageCount: totalPages,
                      ocrPageCount: ocrPageCount,
                      pages: pages,
                    };
                  });
                });
            })
            .then(function (result) {
              if (pdf && pdf.destroy) {
                pdf.destroy();
              }
              post({ type: "complete", result: result });
            })
            .catch(function (error) {
              if (pdf && pdf.destroy) {
                try {
                  pdf.destroy();
                } catch (destroyError) {
                  // Ignore cleanup errors.
                }
              }
              post({ type: "error", message: friendlyError(error) });
            });
        }

        function handleMessage(event) {
          try {
            var data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;

            if (data && data.type === "extract") {
              extract(data);
            }
          } catch (error) {
            fail("Could not start PDF extraction. " + String(error && error.message ? error.message : error));
          }
        }

        window.addEventListener("message", handleMessage);
        document.addEventListener("message", handleMessage);

        if (!sentReady) {
          sentReady = true;
          post({ type: "ready" });
        }

        window.addEventListener("error", function (event) {
          if (event && event.message) {
            fail("Extraction tool error. " + event.message);
          }
        });
      })();
    </script>
  </body>
</html>`;
