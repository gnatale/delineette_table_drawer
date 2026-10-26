import { RenderingCancelledException } from "pdfjs-dist";

/** True when pdf.js aborted a render via `RenderTask.cancel()`. */
export function isRenderingCancelled(error: unknown): boolean {
  return error instanceof RenderingCancelledException;
}
