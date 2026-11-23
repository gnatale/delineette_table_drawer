import type { SelectHit } from "../editor/hitTest.ts";
import type { SelectionChrome } from "./overlayPaint.ts";

export const SELECTION_HANDLE_LABEL = "Drag to select cells";
export const HEADER_HANDLE_LABEL = "Drag to mark header rows";

/** Hover copy anchored at a grip. CSS offsets the bubble from this point. */
export type HandleHoverLabel = {
  kind: "selection-handle" | "header-handle";
  text: string;
  /** Percent of the page frame, from the grip's bottom-right corner. */
  leftPercent: number;
  topPercent: number;
};

/**
 * Label for the header bar or the cell-range grip under the pointer.
 * Returns null during a drag, when the pointer is on anything else, when
 * that grip is not painted, or when the page view size is not positive.
 * The anchor is the grip's bottom-right corner in view space.
 */
export function handleHoverLabel(input: {
  pointerHit: SelectHit | null;
  selectionChrome: SelectionChrome | null;
  viewWidth: number;
  viewHeight: number;
  gestureActive: boolean;
}): HandleHoverLabel | null {
  if (input.gestureActive || !input.pointerHit || !input.selectionChrome) {
    return null;
  }
  if (input.viewWidth <= 0 || input.viewHeight <= 0) {
    return null;
  }

  if (input.pointerHit.kind === "selection-handle") {
    const handle = input.selectionChrome.selectionHandle;
    if (!handle) {
      return null;
    }
    return {
      kind: "selection-handle",
      text: SELECTION_HANDLE_LABEL,
      leftPercent: (handle.x / input.viewWidth) * 100,
      topPercent: (handle.y / input.viewHeight) * 100,
    };
  }

  if (input.pointerHit.kind === "header-handle") {
    const handle = input.selectionChrome.headerHandle;
    if (!handle) {
      return null;
    }
    return {
      kind: "header-handle",
      text: HEADER_HANDLE_LABEL,
      leftPercent: (handle.xMax / input.viewWidth) * 100,
      topPercent: ((handle.y + handle.thickness / 2) / input.viewHeight) * 100,
    };
  }

  return null;
}
