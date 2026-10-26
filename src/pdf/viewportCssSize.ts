import type { PDFPageProxy } from "pdfjs-dist";

export type ViewportCssSize = {
  width: number;
  height: number;
};

/**
 * CSS pixel width and height for a pdf.js viewport. Values are floored because
 * canvas dimensions and stack layout must use the same integers as
 * {@link renderPageToCanvas}.
 */
export function floorViewportCssSize(viewport: {
  width: number;
  height: number;
}): ViewportCssSize {
  return {
    width: Math.floor(viewport.width),
    height: Math.floor(viewport.height),
  };
}

/** Floored CSS size for a page at the given scale and display rotation. */
export function pageViewportCssSize(
  page: PDFPageProxy,
  scale: number,
  rotationDegrees: number,
): ViewportCssSize {
  const viewport = page.getViewport({ scale, rotation: rotationDegrees });
  return floorViewportCssSize(viewport);
}
