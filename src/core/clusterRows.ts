import type { Rect } from "./types.ts";

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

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
  const tolerance = Math.max(2, 0.35 * median(heights));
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
