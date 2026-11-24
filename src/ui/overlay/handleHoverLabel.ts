import type { SelectHit } from "../editor/hitTest.ts";
import type { SelectionChrome } from "./overlayPaint.ts";

export const MOVE_HANDLE_LABEL = "Drag to move grid";
export const HEADER_HANDLE_LABEL = "Drag to mark header rows";

/** Hover copy anchored at a grip. CSS offsets the bubble from this point. */
export type HandleHoverLabel = {
  kind: "move-handle" | "header-handle";
  text: string;
  /** Percent of the page frame, from the grip anchor corner. */
  leftPercent: number;
  topPercent: number;
};

/**
 * Label for the header bar or the grid move grip under the pointer.
 * Returns null during a drag, when the pointer is on anything else, when
 * that grip is not painted, or when the page view size is not positive.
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

  if (input.pointerHit.kind === "move-handle") {
    const handle = input.selectionChrome.moveHandle;
    if (!handle) {
      return null;
    }
    const anchorX = handle.x + handle.size;
    const anchorY = handle.y + handle.size;
    return {
      kind: "move-handle",
      text: MOVE_HANDLE_LABEL,
      leftPercent: (anchorX / input.viewWidth) * 100,
      topPercent: (anchorY / input.viewHeight) * 100,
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
