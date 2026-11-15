import { rowCategoriesAfterRowRemove } from "./rowCategories.ts";
import type { Grid, SegmentRef } from "./types.ts";

export type RemoveSpanAxis = "column" | "row";

export type RemoveSpanFailure =
  { reason: "span_out_of_range" } | { reason: "only_one_span" };

export type RemoveSpanResult =
  { ok: true; value: Grid } | ({ ok: false } & RemoveSpanFailure);

/** Number of spans on one axis. */
function spanCount(boundaryCount: number): number {
  return boundaryCount - 1;
}

/** After removing column span `spanIndex`, drop refs on the deleted line and
 * removed span, decrement `columnIndex` where it is greater than `spanIndex`. */
function remapRemovedSegmentsForColumnRemove(
  removedSegments: SegmentRef[],
  spanIndex: number,
): SegmentRef[] {
  const filtered = removedSegments.filter((ref) => {
    if (ref.axis === "vertical" && ref.columnIndex === spanIndex + 1) {
      return false;
    }
    if (ref.axis === "horizontal" && ref.columnIndex === spanIndex) {
      return false;
    }
    return true;
  });
  let changed = filtered.length !== removedSegments.length;
  const mapped = filtered.map((ref) => {
    if (ref.columnIndex > spanIndex) {
      changed = true;
      return { ...ref, columnIndex: ref.columnIndex - 1 };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

/** After removing row span `spanIndex`, drop refs on the deleted line and
 * removed span, decrement `rowIndex` where it is greater than `spanIndex`. */
function remapRemovedSegmentsForRowRemove(
  removedSegments: SegmentRef[],
  spanIndex: number,
): SegmentRef[] {
  const filtered = removedSegments.filter((ref) => {
    if (ref.axis === "horizontal" && ref.rowIndex === spanIndex + 1) {
      return false;
    }
    if (ref.axis === "vertical" && ref.rowIndex === spanIndex) {
      return false;
    }
    return true;
  });
  let changed = filtered.length !== removedSegments.length;
  const mapped = filtered.map((ref) => {
    if (ref.rowIndex > spanIndex) {
      changed = true;
      return { ...ref, rowIndex: ref.rowIndex - 1 };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

/** Merges column span `spanIndex` with the next column: deletes boundary
 * `spanIndex + 1` and leaves all other x coordinates unchanged (wider merged
 * span; outer edges stay put). Remaps `removedSegments`. Fails when only one
 * column span remains or `spanIndex` is out of range. */
export function removeColumnSpan(
  grid: Grid,
  spanIndex: number,
): RemoveSpanResult {
  const prevCols = grid.colBoundaries;
  const spans = spanCount(prevCols.length);
  if (spans <= 1) {
    return { ok: false, reason: "only_one_span" };
  }
  if (spanIndex < 0 || spanIndex >= spans) {
    return { ok: false, reason: "span_out_of_range" };
  }
  const colBoundaries = [
    ...prevCols.slice(0, spanIndex + 1),
    ...prevCols.slice(spanIndex + 2),
  ];
  const removedSegments = remapRemovedSegmentsForColumnRemove(
    grid.removedSegments,
    spanIndex,
  );
  if (removedSegments === grid.removedSegments) {
    return { ok: true, value: { ...grid, colBoundaries } };
  }
  return { ok: true, value: { ...grid, colBoundaries, removedSegments } };
}

/** Merges row span `spanIndex` with the next row: deletes boundary
 * `spanIndex + 1` and leaves all other y coordinates unchanged. Same failure
 * rules and removal remapping as `removeColumnSpan`, on `rowIndex`. Drops
 * `rowCategories[spanIndex]` without relabeling other rows. */
export function removeRowSpan(grid: Grid, spanIndex: number): RemoveSpanResult {
  const prevRows = grid.rowBoundaries;
  const spans = spanCount(prevRows.length);
  if (spans <= 1) {
    return { ok: false, reason: "only_one_span" };
  }
  if (spanIndex < 0 || spanIndex >= spans) {
    return { ok: false, reason: "span_out_of_range" };
  }
  const rowBoundaries = [
    ...prevRows.slice(0, spanIndex + 1),
    ...prevRows.slice(spanIndex + 2),
  ];
  const removedSegments = remapRemovedSegmentsForRowRemove(
    grid.removedSegments,
    spanIndex,
  );
  const rowCategories = rowCategoriesAfterRowRemove(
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

/** Dispatches to `removeColumnSpan` or `removeRowSpan` for UI that selects
 * axis and span together. */
export function removeSpan(
  grid: Grid,
  axis: RemoveSpanAxis,
  spanIndex: number,
): RemoveSpanResult {
  return axis === "column"
    ? removeColumnSpan(grid, spanIndex)
    : removeRowSpan(grid, spanIndex);
}
