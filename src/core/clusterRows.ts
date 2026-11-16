import { median } from "./median.ts";
import type { Rect } from "./types.ts";

function anchorY(item: Rect): number {
  return (item.yMin + item.yMax) / 2;
}

/** True when all coordinates are finite and the rectangle has positive area. */
export function hasPositiveArea(rect: Rect): boolean {
  if (
    !Number.isFinite(rect.xMin) ||
    !Number.isFinite(rect.xMax) ||
    !Number.isFinite(rect.yMin) ||
    !Number.isFinite(rect.yMax)
  ) {
    return false;
  }
  return rect.xMax > rect.xMin && rect.yMax > rect.yMin;
}

/**
 * Vertical anchor clustering.
 * Items sorted by anchor y then `xMin`. Tolerance is `max(2 pt, 0.35 × median
 * height)` of `items`. A run joins the open cluster when its anchor is
 * strictly less than that tolerance from the first run in the cluster.
 */
export function clusterRows<T extends Rect>(items: readonly T[]): T[][] {
  if (items.length === 0) {
    return [];
  }
  const heights = items.map((item) => item.yMax - item.yMin);
  // `items` is non-empty here, so `heights` has at least one sample.
  const heightMedian = median(heights)!;
  const tolerance = Math.max(2, 0.35 * heightMedian);
  const sorted = [...items].sort(
    (a, b) => anchorY(a) - anchorY(b) || a.xMin - b.xMin,
  );
  const clusters: T[][] = [];
  for (const item of sorted) {
    const y = anchorY(item);
    const last = clusters[clusters.length - 1];
    if (last && y - anchorY(last[0]!) < tolerance) {
      last.push(item);
    } else {
      clusters.push([item]);
    }
  }
  return clusters;
}
