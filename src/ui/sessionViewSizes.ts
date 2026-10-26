import type { PDFDocumentProxy } from "pdfjs-dist";

import type { ViewSize } from "../core/types.ts";
import { pageGeometryFromProxy, viewSizeForPage } from "../pdf/index.ts";

/**
 * View-space page sizes for reconcile after a project load, using rotation
 * offsets from the project file (before padding to page count).
 */
export async function viewSizesForDocument(
  document: PDFDocumentProxy,
  rotationOffsets: readonly number[],
): Promise<ViewSize[]> {
  const sizes: ViewSize[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber);
    const geometry = pageGeometryFromProxy(page);
    const pageIndex = pageNumber - 1;
    const offset = rotationOffsets[pageIndex] ?? 0;
    const { viewWidth, viewHeight } = viewSizeForPage(geometry, offset);
    sizes.push({ viewWidth, viewHeight });
  }
  return sizes;
}
