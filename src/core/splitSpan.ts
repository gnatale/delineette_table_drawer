import { rowCategoriesAfterRowSplit } from "./rowCategories.ts";
import { MIN_BOUNDARY_GAP_PT, type Grid, type SegmentRef } from "./types.ts";

export type SplitSpanAxis = "column" | "row";

export type SplitSpanFailure =
  { reason: "span_out_of_range" } | { reason: "span_too_narrow" };

export type SplitSpanResult =
  { ok: true; value: Grid } | ({ ok: false } & SplitSpanFailure);

/** Number of spans on one axis. */
function spanCount(boundaryCount: number): number {
  return boundaryCount - 1;
}

/** True when a midpoint split would leave at least `MIN_BOUNDARY_GAP_PT` on each side. */
function spanIsSplittable(lo: number, hi: number): boolean {
  return hi - lo >= 2 * MIN_BOUNDARY_GAP_PT;
}

/** After a column split at span `spanIndex`, bump `columnIndex` only where it is
 * greater than `spanIndex`; returns the same array reference if nothing changed. */
function remapRemovedSegmentsForColumnSplit(
  removedSegments: SegmentRef[],
  spanIndex: number,
): SegmentRef[] {
  let changed = false;
  const mapped = removedSegments.map((ref) => {
    if (ref.columnIndex > spanIndex) {
      changed = true;
      return { ...ref, columnIndex: ref.columnIndex + 1 };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

/** After a row split at span `spanIndex`, bump `rowIndex` only where it
 * is greater than `spanIndex`; returns the same array reference if nothing changed. */
function remapRemovedSegmentsForRowSplit(
  removedSegments: SegmentRef[],
  spanIndex: number,
): SegmentRef[] {
  let changed = false;
  const mapped = removedSegments.map((ref) => {
    if (ref.rowIndex > spanIndex) {
      changed = true;
      return { ...ref, rowIndex: ref.rowIndex + 1 };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

/** Inserts a vertical boundary at the midpoint of column span `spanIndex`
 * (new index `spanIndex + 1`). Does not add removal entries; the new line and
 * its spans are drawable. Fails with `span_out_of_range` or `span_too_narrow`
 * when the span cannot be split. */
export function splitColumnSpan(
  grid: Grid,
  spanIndex: number,
): SplitSpanResult {
  const prevCols = grid.colBoundaries;
  if (spanIndex < 0 || spanIndex >= spanCount(prevCols.length)) {
    return { ok: false, reason: "span_out_of_range" };
  }
  const lo = prevCols[spanIndex];
  const hi = prevCols[spanIndex + 1];
  if (!spanIsSplittable(lo, hi)) {
    return { ok: false, reason: "span_too_narrow" };
  }
  const midpoint = (lo + hi) / 2;
  const colBoundaries = [
    ...prevCols.slice(0, spanIndex + 1),
    midpoint,
    ...prevCols.slice(spanIndex + 1),
  ];
  const removedSegments = remapRemovedSegmentsForColumnSplit(
    grid.removedSegments,
    spanIndex,
  );
  if (removedSegments === grid.removedSegments) {
    return { ok: true, value: { ...grid, colBoundaries } };
  }
  return { ok: true, value: { ...grid, colBoundaries, removedSegments } };
}

/** Inserts a horizontal boundary at the midpoint of row span `spanIndex`
 * (new index `spanIndex + 1`). Same failure and removal rules as
 * `splitColumnSpan`, on `rowIndex`. Remaps `rowCategories` so the header
 * prefix stays a prefix. */
export function splitRowSpan(grid: Grid, spanIndex: number): SplitSpanResult {
  const prevRows = grid.rowBoundaries;
  if (spanIndex < 0 || spanIndex >= spanCount(prevRows.length)) {
    return { ok: false, reason: "span_out_of_range" };
  }
  const lo = prevRows[spanIndex];
  const hi = prevRows[spanIndex + 1];
  if (!spanIsSplittable(lo, hi)) {
    return { ok: false, reason: "span_too_narrow" };
  }
  const midpoint = (lo + hi) / 2;
  const rowBoundaries = [
    ...prevRows.slice(0, spanIndex + 1),
    midpoint,
    ...prevRows.slice(spanIndex + 1),
  ];
  const removedSegments = remapRemovedSegmentsForRowSplit(
    grid.removedSegments,
    spanIndex,
  );
  const rowCategories = rowCategoriesAfterRowSplit(
    grid.rowCategories,
    spanIndex,
  );
  if (removedSegments === grid.removedSegments) {
    return { ok: true, value: { ...grid, rowBoundaries, rowCategories } };
  }
  return {
    ok: true,
    value: { ...grid, rowBoundaries, rowCategories, removedSegments },
  };
}

/** Dispatches to `splitColumnSpan` or `splitRowSpan` for UI that selects axis and span together. */
export function splitSpan(
  grid: Grid,
  axis: SplitSpanAxis,
  spanIndex: number,
): SplitSpanResult {
  return axis === "column"
    ? splitColumnSpan(grid, spanIndex)
    : splitRowSpan(grid, spanIndex);
}
