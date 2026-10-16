import { MIN_BOUNDARY_GAP_PT, type Grid, type ViewSize } from "./types.ts";

/**
 * Limits how far a grid may slide on one axis so every boundary stays in
 * `[0, extent]`. When the grid's span already exceeds the page extent,
 * returns `0`.
 */
function clampTranslationDelta(
  boundaries: number[],
  delta: number,
  extent: number,
): number {
  const first = boundaries[0];
  const last = boundaries[boundaries.length - 1];
  const minDelta = -first;
  const maxDelta = extent - last;
  if (minDelta > maxDelta) {
    /* No translation can keep every boundary in [0, extent] (table span > extent). 
    Valid grids from createGrid cannot hit this for the same view;
    return 0 in this case (that is, no translation is allowed. Change this 
    behaviour if needed later). */
    return 0;
  }
  /* clamp delta into [minDelta, maxDelta]: left edge at 0, right edge at extent */
  return Math.min(Math.max(delta, minDelta), maxDelta);
}

/** Translates every boundary; The translation is clamped so the grid stays on the page
 * (see clamp function for edge cases). */
export function moveGrid(
  grid: Grid,
  dx: number,
  dy: number,
  view: ViewSize,
): Grid {
  const clampedDx = clampTranslationDelta(
    grid.colBoundaries,
    dx,
    view.viewWidth,
  );
  const clampedDy = clampTranslationDelta(
    grid.rowBoundaries,
    dy,
    view.viewHeight,
  );
  return {
    ...grid,
    colBoundaries: grid.colBoundaries.map((value) => value + clampedDx),
    rowBoundaries: grid.rowBoundaries.map((value) => value + clampedDy),
  };
}

export type DragBoundaryAxis = "column" | "row";

function assertBoundaryIndexInRange(
  boundaryIndex: number,
  length: number,
  axis: DragBoundaryAxis,
): void {
  if (boundaryIndex < 0 || boundaryIndex >= length) {
    throw new RangeError(
      `dragBoundary: boundaryIndex ${boundaryIndex} out of range for ${axis} boundaries (length ${length})`,
    );
  }
}

/**
 * Clamps a single boundary drag to `[0, extent]`, at least `MIN_BOUNDARY_GAP_PT`
 * from each neighbor, and the current position when those limits overlap.
 */
function clampDraggedBoundary(
  boundaries: number[],
  index: number,
  newCoordinate: number,
  extent: number,
): number {
  const prev = index > 0 ? boundaries[index - 1] : undefined;
  const next =
    index < boundaries.length - 1 ? boundaries[index + 1] : undefined;

  const lo = prev !== undefined ? prev + MIN_BOUNDARY_GAP_PT : 0;
  const hi = next !== undefined ? next - MIN_BOUNDARY_GAP_PT : extent;

  if (lo > hi) {
    /* For valid grids, this should never happen because neighboring boundaries
    are separated by at least 2*MIN_BOUNDARY_GAP_PT. Return the current position
    to avoid throwing. */
    return boundaries[index];
  }
  return Math.min(Math.max(newCoordinate, lo), hi);
}

/**
 * Moves one column or row boundary to `newCoordinate` (clamped to neighbors,
 * minimum gap, and page edges). Removals keep the same indices.
 */
export function dragBoundary(
  grid: Grid,
  axis: DragBoundaryAxis,
  boundaryIndex: number,
  newCoordinate: number,
  view: ViewSize,
): Grid {
  if (axis === "column") {
    assertBoundaryIndexInRange(
      boundaryIndex,
      grid.colBoundaries.length,
      "column",
    );
    const colBoundaries = [...grid.colBoundaries];
    colBoundaries[boundaryIndex] = clampDraggedBoundary(
      grid.colBoundaries,
      boundaryIndex,
      newCoordinate,
      view.viewWidth,
    );
    return { ...grid, colBoundaries };
  }

  assertBoundaryIndexInRange(boundaryIndex, grid.rowBoundaries.length, "row");
  const rowBoundaries = [...grid.rowBoundaries];
  rowBoundaries[boundaryIndex] = clampDraggedBoundary(
    grid.rowBoundaries,
    boundaryIndex,
    newCoordinate,
    view.viewHeight,
  );
  return { ...grid, rowBoundaries };
}
