import {
  getDocument,
  PasswordException,
  type PDFDocumentProxy,
} from "pdfjs-dist";

import { ensurePdfWorker } from "./setupWorker.ts";

export type LoadPdfFailureReason = "password" | "invalid";

export class LoadPdfError extends Error {
  readonly reason: LoadPdfFailureReason;

  constructor(reason: LoadPdfFailureReason, message: string) {
    super(message);
    this.name = "LoadPdfError";
    this.reason = reason;
  }
}

// Root URL for pdf.js cmaps, standard fonts, and wasm decoders (copied to
// pdfjs/ by Vite). import.meta.env.BASE_URL matches Vite’s `base` option
// (e.g. subpath deploys).
const PDFJS_ASSET_BASE = `${import.meta.env.BASE_URL}pdfjs`;

// instanceof misses errors rebuilt across the pdf.js worker boundary, and
// errors from a second bundled copy of pdfjs-dist (different constructor).
function isPasswordException(error: unknown): boolean {
  if (error instanceof PasswordException) {
    return true;
  }
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: string }).name === "PasswordException"
  );
}

function documentLoadOptions(data: ArrayBuffer | Uint8Array) {
  const copy =
    data instanceof Uint8Array ? data.slice() : new Uint8Array(data).slice();
  return {
    data: copy,
    cMapUrl: `${PDFJS_ASSET_BASE}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${PDFJS_ASSET_BASE}/standard_fonts/`,
    // Trailing slash required. pdf.js fetches jbig2.wasm from here to decode
    // CCITT fax and JBIG2 images (the text layer of many scanned PDFs).
    wasmUrl: `${PDFJS_ASSET_BASE}/wasm/`,
  };
}

/**
 * Load a PDF from in-memory bytes. Rejects password-protected files without prompting.
 */
export async function loadDocument(
  data: ArrayBuffer | Uint8Array,
): Promise<PDFDocumentProxy> {
  ensurePdfWorker();

  const loadingTask = getDocument(documentLoadOptions(data));

  try {
    return await loadingTask.promise;
  } catch (error: unknown) {
    if (isPasswordException(error)) {
      throw new LoadPdfError(
        "password",
        "This PDF is password-protected and cannot be opened.",
      );
    }
    throw new LoadPdfError("invalid", "Could not open this PDF.");
  }
}
