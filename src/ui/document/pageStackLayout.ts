import type { PDFPageProxy } from "pdfjs-dist";

import { pageViewportCssSize } from "../../pdf/viewportCssSize.ts";
import {
  effectiveRotate,
  normalizeQuarterTurn,
  type QuarterTurn,
} from "../../pdf/rotation.ts";
import {
  PAGE_STACK_GAP_PX,
  PAGE_STACK_PADDING_PX,
} from "./pageStackConstants.ts";

export type PageStackEntry = {
  pageIndex: number;
  top: number;
  width: number;
  height: number;
};

export type PageStackLayout = {
  entries: PageStackEntry[];
  /** Total scrollable content height including padding. */
  stackHeight: number;
  contentWidth: number;
};

export type VisibleRange = {
  startIndex: number;
  endIndex: number;
};

/** Effective display rotation for a page given PDF /Rotate and user offset. */
export function effectiveRotationForPage(
  page: PDFPageProxy,
  rotationOffset: QuarterTurn,
): QuarterTurn {
  return effectiveRotate(normalizeQuarterTurn(page.rotate), rotationOffset);
}

/**
 * Builds absolute positions for every page in the stack. `top` is relative to
 * the inner content box (below top padding). Total height includes padding and
 * gaps. `contentWidth` is the widest page; the stack uses it as its width and
 * stretches to the viewport when the pages are narrower.
 */
export function buildPageStackLayout(
  pages: PDFPageProxy[],
  scale: number,
  pageRotationOffsets: readonly number[],
): PageStackLayout {
  const entries: PageStackEntry[] = [];
  let top = PAGE_STACK_PADDING_PX;
  let contentWidth = 0;

  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i]!;
    const offset = (pageRotationOffsets[i] ?? 0) as QuarterTurn;
    const rotation = effectiveRotationForPage(page, offset);
    const { width, height } = pageViewportCssSize(page, scale, rotation);
    entries.push({ pageIndex: i, top, width, height });
    contentWidth = Math.max(contentWidth, width);
    top += height;
    if (i < pages.length - 1) {
      top += PAGE_STACK_GAP_PX;
    }
  }

  const stackHeight = top + PAGE_STACK_PADDING_PX;
  return { entries, stackHeight, contentWidth };
}

/**
 * Which pages to mount in the virtualized stack: every page whose layout box
 * intersects the scroll viewport, expanded by overscan so nearby pages are
 * pre-rendered before they scroll into view.
 *
 * @param layout - Stack geometry from {@link buildPageStackLayout}; `entry.top`
 *   and height are in the same coordinate system as `scrollTop`.
 * @param scrollTop - Current vertical scroll offset of the document scroll
 *   container (pixels from the top of the scrollable content).
 * @param viewportHeight - Visible height of that scroll container (`clientHeight`).
 * @param overscanPx - Extra pixels added above and below the viewport when
 *   testing intersection; typically about one screen height.
 * @returns Inclusive `pageIndex` range, or `{ startIndex: 0, endIndex: -1 }`
 *   when there are no pages.
 */
export function visiblePageRange(
  layout: PageStackLayout,
  scrollTop: number,
  viewportHeight: number,
  overscanPx: number,
): VisibleRange {
  if (layout.entries.length === 0) {
    return { startIndex: 0, endIndex: -1 };
  }

  const viewTop = scrollTop - overscanPx;
  const viewBottom = scrollTop + viewportHeight + overscanPx;

  let startIndex = layout.entries.length;
  let endIndex = -1;

  for (const entry of layout.entries) {
    const pageBottom = entry.top + entry.height;
    if (pageBottom >= viewTop && entry.top <= viewBottom) {
      startIndex = Math.min(startIndex, entry.pageIndex);
      endIndex = Math.max(endIndex, entry.pageIndex);
    }
  }

  if (endIndex < 0) {
    return { startIndex: 0, endIndex: 0 };
  }

  return { startIndex, endIndex };
}

/** Page index whose top edge is closest to `scrollTop` (for fit-width). */
export function nearestPageIndexFromLayout(
  layout: PageStackLayout,
  scrollTop: number,
): number {
  if (layout.entries.length === 0) {
    return 0;
  }

  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const entry of layout.entries) {
    const distance = Math.abs(entry.top - scrollTop);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = entry.pageIndex;
    }
  }

  return bestIndex;
}

/** Scroll offset that places the page top near the stack top padding. */
export function scrollTopForPage(
  layout: PageStackLayout,
  pageIndex: number,
): number | null {
  const entry = layout.entries.find((e) => e.pageIndex === pageIndex);
  if (!entry) {
    return null;
  }
  return Math.max(0, entry.top - PAGE_STACK_PADDING_PX);
}
