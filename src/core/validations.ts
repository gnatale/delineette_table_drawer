import {
  validateRowCategories,
  type RowCategoriesValidationFailure,
} from "./rowCategories.ts";
import {
  MIN_BOUNDARY_GAP_PT,
  type Grid,
  type SegmentRef,
  type ViewSize,
} from "./types.ts";

export function segmentRefsEqual(a: SegmentRef, b: SegmentRef): boolean {
  return (
    a.axis === b.axis &&
    a.rowIndex === b.rowIndex &&
    a.columnIndex === b.columnIndex
  );
}

export type BoundariesValidationFailure =
  | { reason: "invalid_extent" }
  | { reason: "too_few_boundaries" }
  | { reason: "non_finite_boundary"; index: number }
  | { reason: "boundary_out_of_range"; index: number }
  | { reason: "gap_too_small"; index: number };

export type BoundariesValidationResult =
  { ok: true } | ({ ok: false } & BoundariesValidationFailure);

export type SegmentRefValidationFailure =
  | { reason: "invalid_column_count" }
  | { reason: "invalid_row_count" }
  | { reason: "invalid_vertical_segment" }
  | { reason: "invalid_horizontal_segment" };

export type SegmentRefValidationResult =
  { ok: true } | ({ ok: false } & SegmentRefValidationFailure);

export type GridValidationFailure =
  | ({ reason: "col_boundaries_invalid" } & {
      details: BoundariesValidationFailure;
    })
  | ({ reason: "row_boundaries_invalid" } & {
      details: BoundariesValidationFailure;
    })
  | {
      reason: "removed_segment_invalid";
      ref: SegmentRef;
      details: SegmentRefValidationFailure;
    }
  | { reason: "duplicate_removed_segment"; ref: SegmentRef }
  | {
      reason: "row_categories_invalid";
      details: RowCategoriesValidationFailure;
    };

export type GridValidationResult =
  { ok: true } | ({ ok: false } & GridValidationFailure);

/** Strictly increasing boundaries with minimum gap and within [0, extent]. */
export function validateBoundaries(
  boundaries: number[],
  extent: number,
): BoundariesValidationResult {
  if (!Number.isFinite(extent) || extent < 0) {
    return { ok: false, reason: "invalid_extent" };
  }
  if (boundaries.length < 2) {
    return { ok: false, reason: "too_few_boundaries" };
  }
  let prev = boundaries[0];
  if (!Number.isFinite(prev)) {
    return { ok: false, reason: "non_finite_boundary", index: 0 };
  }
  if (prev < 0 || prev > extent) {
    return { ok: false, reason: "boundary_out_of_range", index: 0 };
  }
  for (let i = 1; i < boundaries.length; i++) {
    const value = boundaries[i];
    if (!Number.isFinite(value)) {
      return { ok: false, reason: "non_finite_boundary", index: i };
    }
    if (value < 0 || value > extent) {
      return { ok: false, reason: "boundary_out_of_range", index: i };
    }
    if (value - prev < MIN_BOUNDARY_GAP_PT) {
      return { ok: false, reason: "gap_too_small", index: i };
    }
    prev = value;
  }
  return { ok: true };
}

/** Convenience wrapper for `validateBoundaries` when only checking validity. */
export function boundariesAreValid(
  boundaries: number[],
  extent: number,
): boolean {
  return validateBoundaries(boundaries, extent).ok;
}

/** Verifies segment ref is within grid boundaries. */
export function validateSegmentRef(
  grid: Grid,
  ref: SegmentRef,
): SegmentRefValidationResult {
  const colCount = grid.colBoundaries.length;
  const rowCount = grid.rowBoundaries.length;
  if (colCount < 2) {
    return { ok: false, reason: "invalid_column_count" };
  }
  if (rowCount < 2) {
    return { ok: false, reason: "invalid_row_count" };
  }
  if (ref.axis === "vertical") {
    const inRange =
      ref.columnIndex >= 0 &&
      ref.columnIndex <= colCount - 1 &&
      ref.rowIndex >= 0 &&
      ref.rowIndex <= rowCount - 2;
    if (!inRange) {
      return { ok: false, reason: "invalid_vertical_segment" };
    }
    return { ok: true };
  }
  if (ref.axis === "horizontal") {
    const inRange =
      ref.rowIndex >= 0 &&
      ref.rowIndex <= rowCount - 1 &&
      ref.columnIndex >= 0 &&
      ref.columnIndex <= colCount - 2;
    if (!inRange) {
      return { ok: false, reason: "invalid_horizontal_segment" };
    }
    return { ok: true };
  }
  return { ok: false, reason: "invalid_horizontal_segment" };
}

/** Convenience wrapper for `validateSegmentRef` when only checking validity. */
export function segmentRefInRange(grid: Grid, ref: SegmentRef): boolean {
  return validateSegmentRef(grid, ref).ok;
}

/**
 * Checks that a grid is well-formed for the given view-space page size:
 * - column and row boundaries are valid;
 * - each `removedSegments` entry must refer to a valid vertical or
 * horizontal segment;
 * - removed segment refs must be unique.
 * Stops at the first problem and reports the reason for failure.
 */
export function validateGrid(grid: Grid, view: ViewSize): GridValidationResult {
  const col = validateBoundaries(grid.colBoundaries, view.viewWidth);
  if (!col.ok) {
    return {
      ok: false,
      reason: "col_boundaries_invalid",
      details: col,
    };
  }
  const row = validateBoundaries(grid.rowBoundaries, view.viewHeight);
  if (!row.ok) {
    return {
      ok: false,
      reason: "row_boundaries_invalid",
      details: row,
    };
  }
  const seen = new Set<string>();
  for (const ref of grid.removedSegments) {
    const segment = validateSegmentRef(grid, ref);
    if (!segment.ok) {
      return {
        ok: false,
        reason: "removed_segment_invalid",
        ref,
        details: { reason: segment.reason },
      };
    }
    const key = `${ref.axis}:${ref.rowIndex}:${ref.columnIndex}`;
    if (seen.has(key)) {
      return { ok: false, reason: "duplicate_removed_segment", ref };
    }
    seen.add(key);
  }
  const rowCount = grid.rowBoundaries.length - 1;
  const categories = validateRowCategories(grid.rowCategories, rowCount);
  if (!categories.ok) {
    if (categories.reason === "length_mismatch") {
      return {
        ok: false,
        reason: "row_categories_invalid",
        details: { reason: "length_mismatch" },
      };
    }
    return {
      ok: false,
      reason: "row_categories_invalid",
      details: { reason: categories.reason, index: categories.index },
    };
  }
  return { ok: true };
}

/** Convenience wrapper for `validateGrid` when only checking validity. */
export function gridIsValid(grid: Grid, view: ViewSize): boolean {
  return validateGrid(grid, view).ok;
}
