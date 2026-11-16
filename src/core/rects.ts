import type { Rect } from "./types.ts";

/** True when the axis-aligned rectangles share a region with positive area.
 * Shared edges or corners alone do not count. */
export function rectsOverlapPositive(a: Rect, b: Rect): boolean {
  const w = Math.min(a.xMax, b.xMax) - Math.max(a.xMin, b.xMin);
  const h = Math.min(a.yMax, b.yMax) - Math.max(a.yMin, b.yMin);
  return w > 0 && h > 0;
}
