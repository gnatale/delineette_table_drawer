import type { ViewPoint } from "../../pdf/viewSpace.ts";

/** View-space gap between the grid's top-left corner and the move grip. */
export const MOVE_HANDLE_GAP_PT = 4;

export type MoveHandleRect = { x: number; y: number; size: number };

/** Top-left move grip in view space, clamped so the square stays on the page. */
export function moveHandleTopLeft(
  gridXMin: number,
  gridYMin: number,
  handleSize: number,
  viewWidth: number,
  viewHeight: number,
): MoveHandleRect {
  let x = gridXMin - MOVE_HANDLE_GAP_PT - handleSize;
  let y = gridYMin - MOVE_HANDLE_GAP_PT - handleSize;
  if (x < 0) {
    x = 0;
  }
  if (y < 0) {
    y = 0;
  }
  if (x + handleSize > viewWidth) {
    x = Math.max(0, viewWidth - handleSize);
  }
  if (y + handleSize > viewHeight) {
    y = Math.max(0, viewHeight - handleSize);
  }
  return { x, y, size: handleSize };
}

/** True when `point` lies inside the move grip square. */
export function pointInMoveHandle(
  point: ViewPoint,
  handle: MoveHandleRect,
): boolean {
  return (
    point.x >= handle.x &&
    point.x <= handle.x + handle.size &&
    point.y >= handle.y &&
    point.y <= handle.y + handle.size
  );
}
