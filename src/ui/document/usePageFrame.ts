import { useMemo } from "react";
import type { PDFPageProxy } from "pdfjs-dist";

import { pageGeometryFromProxy } from "../../pdf/pageGeometry.ts";
import type { QuarterTurn } from "../../pdf/rotation.ts";
import { viewSizeForPage } from "../../pdf/viewSpace.ts";

/** Viewport and view-space size for one page at the current scale and rotation offset. */
export function usePageFrame(
  page: PDFPageProxy,
  scale: number,
  rotationOffset: QuarterTurn,
) {
  const geometry = useMemo(() => pageGeometryFromProxy(page), [page]);

  const { viewWidth, viewHeight, effectiveRotate } = useMemo(
    () => viewSizeForPage(geometry, rotationOffset),
    [geometry, rotationOffset],
  );

  const viewport = useMemo(
    () => page.getViewport({ scale, rotation: effectiveRotate }),
    [page, scale, effectiveRotate],
  );

  return {
    geometry,
    viewWidth,
    viewHeight,
    effectiveRotate,
    viewport,
    pageIndex: geometry.pageIndex,
    userUnit: geometry.userUnit,
  };
}

export type PageFrameData = ReturnType<typeof usePageFrame>;
