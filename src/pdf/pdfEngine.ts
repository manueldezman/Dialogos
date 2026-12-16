import { Asset } from "expo-asset";
import { File } from "expo-file-system";

import pdfjsSourceAsset from "../../assets/vendor/pdfjs/pdf.min.js.html";
import pdfjsWorkerAsset from "../../assets/vendor/pdfjs/pdf.worker.min.js.html";

export type PdfEngineAssets = {
  script: string;
  workerBase64: string;
};

let cachedPromise: Promise<PdfEngineAssets> | null = null;

async function loadPdfEngine(): Promise<PdfEngineAssets> {
  const [pdfjsAsset, workerAsset] = await Asset.loadAsync([
    pdfjsSourceAsset,
    pdfjsWorkerAsset,
  ]);

  if (!pdfjsAsset.localUri || !workerAsset.localUri) {
    throw new Error("The PDF viewer files could not be loaded.");
  }

  const [script, workerBase64] = await Promise.all([
    new File(pdfjsAsset.localUri).text(),
    new File(workerAsset.localUri).base64(),
  ]);

  if (!script || !workerBase64) {
    throw new Error("The PDF viewer files could not be loaded.");
  }

  return { script, workerBase64 };
}

export function getPdfEngineAssets() {
  if (!cachedPromise) {
    cachedPromise = loadPdfEngine().catch((error: unknown) => {
      cachedPromise = null;
      throw error;
    });
  }

  return cachedPromise;
}
