import { defaultRowCategories } from "./rowCategories.ts";
import { validateGrid, type GridValidationFailure } from "./validations.ts";
import {
  MIN_BOUNDARY_GAP_PT,
  type Grid,
  type Rect,
  type ViewSize,
} from "./types.ts";

export type CreateGridInput = {
  id: string;
  pageIndex: number;
  colBoundaries: number[];
  rowBoundaries: number[];
};

export type CreateGridFailure = {
  reason: "grid_invalid";
  details: GridValidationFailure;
};

export type CreateGridResult =
  { ok: true; value: Grid } | ({ ok: false } & CreateGridFailure);

/** Builds a grid with explicit boundaries; rejects when grid is invalid. */
export function createGrid(
  input: CreateGridInput,
  view: ViewSize,
): CreateGridResult {
  const grid: Grid = {
    id: input.id,
    pageIndex: input.pageIndex,
    colBoundaries: input.colBoundaries,
    rowBoundaries: input.rowBoundaries,
    rowCategories: defaultRowCategories(input.rowBoundaries.length - 1),
    removedSegments: [],
  };
  const validation = validateGrid(grid, view);
  if (!validation.ok) {
    return { ok: false, reason: "grid_invalid", details: validation };
  }
  return { ok: true, value: grid };
}

export type CreateUniformGridInput = {
  id: string;
  pageIndex: number;
  rect: Rect;
  rows: number;
  columns: number;
};

export type CreateUniformGridFailure =
  | { reason: "invalid_row_or_column_count" }
  | { reason: "empty_rect_after_clamp" }
  | { reason: "insufficient_width" }
  | { reason: "insufficient_height" };

export type CreateUniformGridResult =
  | { ok: true; value: Grid }
  | ({ ok: false } & CreateUniformGridFailure)
  | ({ ok: false } & CreateGridFailure);

function normalizeRect(rect: Rect): Rect {
  return {
    xMin: Math.min(rect.xMin, rect.xMax),
    xMax: Math.max(rect.xMin, rect.xMax),
    yMin: Math.min(rect.yMin, rect.yMax),
    yMax: Math.max(rect.yMin, rect.yMax),
  };
}

function clampRect(rect: Rect, view: ViewSize): Rect {
  return {
    xMin: Math.max(0, Math.min(view.viewWidth, rect.xMin)),
    xMax: Math.max(0, Math.min(view.viewWidth, rect.xMax)),
    yMin: Math.max(0, Math.min(view.viewHeight, rect.yMin)),
    yMax: Math.max(0, Math.min(view.viewHeight, rect.yMax)),
  };
}

function uniformBoundaries(
  min: number,
  max: number,
  spanCount: number,
): number[] {
  const boundaries: number[] = [];
  for (let i = 0; i <= spanCount; i++) {
    boundaries.push(min + ((max - min) * i) / spanCount);
  }
  return boundaries;
}

/**
 * Creates a grid with uniform boundaries.
 * Normalizes an inverted drag (needed so that the direction of the drag does not matter),
 * clamps to the page boundaries, and divides the box into
 * equal row/column spans.
 */
export function createUniformGrid(
  input: CreateUniformGridInput,
  view: ViewSize,
): CreateUniformGridResult {
  if (
    !Number.isFinite(input.rows) ||
    !Number.isFinite(input.columns) ||
    input.rows < 1 ||
    input.columns < 1 ||
    !Number.isInteger(input.rows) ||
    !Number.isInteger(input.columns)
  ) {
    return { ok: false, reason: "invalid_row_or_column_count" };
  }

  const clamped = clampRect(normalizeRect(input.rect), view);
  const width = clamped.xMax - clamped.xMin;
  const height = clamped.yMax - clamped.yMin;
  if (width <= 0 || height <= 0) {
    return { ok: false, reason: "empty_rect_after_clamp" };
  }

  const minWidth = input.columns * MIN_BOUNDARY_GAP_PT;
  const minHeight = input.rows * MIN_BOUNDARY_GAP_PT;
  if (width < minWidth) {
    return { ok: false, reason: "insufficient_width" };
  }
  if (height < minHeight) {
    return { ok: false, reason: "insufficient_height" };
  }

  return createGrid(
    {
      id: input.id,
      pageIndex: input.pageIndex,
      colBoundaries: uniformBoundaries(
        clamped.xMin,
        clamped.xMax,
        input.columns,
      ),
      rowBoundaries: uniformBoundaries(clamped.yMin, clamped.yMax, input.rows),
    },
    view,
  );
}
