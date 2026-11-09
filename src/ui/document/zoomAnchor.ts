/** Viewport point that stays over the same spot on the page
 * when the scale changes. */
export type ZoomAnchor = {
  clientX: number;
  clientY: number;
  /** Page under the anchor, or null when the point is not on a page. */
  pageNumber: number | null;
  /** CSS-pixel offset from that page's top-left when the anchor was captured. */
  pageX: number;
  pageY: number;
};

/** Returns the center of the viewport as a client point. Page offsets are filled in by the caller. */
export function anchorAtCenter(rect: DOMRect): {
  clientX: number;
  clientY: number;
} {
  return {
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  };
}

/** Anchor that tracks a point on a page, or a bare client point when no page was hit. */
export function zoomAnchorAt(
  clientX: number,
  clientY: number,
  page: { pageNumber: number; left: number; top: number } | null,
): ZoomAnchor {
  if (!page) {
    return { clientX, clientY, pageNumber: null, pageX: 0, pageY: 0 };
  }
  return {
    clientX,
    clientY,
    pageNumber: page.pageNumber,
    pageX: clientX - page.left,
    pageY: clientY - page.top,
  };
}

/**
 * Scroll delta that puts the scaled page point back under the anchor.
 * The page grows from its top-left, so the stored offset is multiplied by
 * the scale ratio. The page's left inset is not proportional to scale: it
 * recenters while the page fits in the viewport.
 */
export function scrollDeltaForPageAnchor(
  anchor: ZoomAnchor,
  pageLeft: number,
  pageTop: number,
  ratio: number,
): { dx: number; dy: number } {
  return {
    dx: pageLeft + anchor.pageX * ratio - anchor.clientX,
    dy: pageTop + anchor.pageY * ratio - anchor.clientY,
  };
}

/** Adjust scroll so the anchor still marks the same point on the page after scale changes. */
export function scrollToHoldAnchor(
  el: HTMLDivElement,
  anchor: ZoomAnchor,
  prevScale: number,
  nextScale: number,
): void {
  const rect = el.getBoundingClientRect();
  const contentX = el.scrollLeft + (anchor.clientX - rect.left);
  const contentY = el.scrollTop + (anchor.clientY - rect.top);
  const ratio = nextScale / prevScale;
  el.scrollLeft = contentX * ratio - (anchor.clientX - rect.left);
  el.scrollTop = contentY * ratio - (anchor.clientY - rect.top);
}
