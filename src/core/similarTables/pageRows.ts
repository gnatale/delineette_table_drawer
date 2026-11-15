import { clusterRows, hasPositiveArea } from "../clusterRows.ts";
import type { Rect, TextRun } from "../types.ts";

export type PageRow = Rect & { runs: readonly TextRun[] };

/**
 * Groups text runs into full-page-width rows by vertical anchor (§6). Does not
 * merge rows for `MIN_BOUNDARY_GAP_PT`. Throws when `viewWidth` is non-finite
 * or negative.
 */
export function pageRowsFromRuns(
  runs: readonly TextRun[],
  viewWidth: number,
): PageRow[] {
  if (!Number.isFinite(viewWidth) || viewWidth < 0) {
    throw new RangeError("viewWidth must be a finite non-negative number");
  }
  const valid = runs.filter(hasPositiveArea);
  const clusters = clusterRows(valid);
  return clusters.map((cluster) => {
    let yMin = Number.POSITIVE_INFINITY;
    let yMax = Number.NEGATIVE_INFINITY;
    for (const run of cluster) {
      yMin = Math.min(yMin, run.yMin);
      yMax = Math.max(yMax, run.yMax);
    }
    return {
      xMin: 0,
      xMax: viewWidth,
      yMin,
      yMax,
      runs: cluster,
    };
  });
}
