import type { PDFPageProxy } from "pdfjs-dist";

import type { QuarterTurn } from "@delineette/pdf/rotation";
import { clampScale } from "../shared/zoom.ts";
import {
  effectiveRotationForPage,
  nearestPageIndexFromLayout,
  type PageStackLayout,
} from "./pageStackLayout.ts";

/** Page whose top edge is closest to the scroll viewport top (from layout). */
export function nearestPageFromLayout(
  pages: PDFPageProxy[],
  layout: PageStackLayout,
  scrollTop: number,
): PDFPageProxy | null {
  if (pages.length === 0) {
    return null;
  }
  const index = nearestPageIndexFromLayout(layout, scrollTop);
  return pages[index] ?? null;
}

/** Scale that fits the page width into the viewport minus horizontal padding, or null if invalid. */
export function scaleToFitWidth(
  page: PDFPageProxy,
  clientWidth: number,
  paddingPx: number,
  rotationOffset: QuarterTurn = 0,
): number | null {
  const rotation = effectiveRotationForPage(page, rotationOffset);
  const viewport = page.getViewport({
    scale: 1,
    rotation,
  });
  const availableWidth = clientWidth - paddingPx * 2;
  if (availableWidth <= 0 || viewport.width <= 0) {
    return null;
  }
  return clampScale(availableWidth / viewport.width);
}
