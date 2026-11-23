import type { SelectHit } from "../editor/hitTest.ts";

/** Active pointer gesture that should keep its cursor even when hover hit is cleared. */
export type ActiveGestureCursor =
  | { kind: "move" }
  | { kind: "boundary"; axis: "column" | "row" }
  | { kind: "selection-handle" }
  | { kind: "header-handle" };

export type OverlayCursorInput = {
  tool: "select" | "create";
  pointerHit: SelectHit | null;
  activeGesture: ActiveGestureCursor | null;
};

/** Maps tool, hover hit, and an in-progress drag to a `page-overlay--*` cursor class. */
export function overlayCursorClass(input: OverlayCursorInput): string {
  if (input.tool === "create") {
    return "page-overlay--create";
  }

  const gesture = input.activeGesture;
  if (gesture) {
    switch (gesture.kind) {
      case "move":
        return "page-overlay--cell-move";
      case "boundary":
        return gesture.axis === "column"
          ? "page-overlay--col-resize"
          : "page-overlay--row-resize";
      case "selection-handle":
        return "page-overlay--selection-handle";
      case "header-handle":
        return "page-overlay--header-handle";
    }
  }

  const hit = input.pointerHit;
  if (!hit) {
    return "page-overlay--select";
  }
  if (hit.kind === "selection-handle") {
    return "page-overlay--selection-handle";
  }
  if (hit.kind === "header-handle") {
    return "page-overlay--header-handle";
  }
  if (hit.kind === "boundary") {
    return hit.axis === "column"
      ? "page-overlay--col-resize"
      : "page-overlay--row-resize";
  }
  if (hit.kind === "interior") {
    return "page-overlay--select";
  }

  return "page-overlay--select";
}
