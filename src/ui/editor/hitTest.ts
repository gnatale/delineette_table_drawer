import { headerPrefixLength } from "../../core/rowCategories.ts";
import type { Grid } from "../../core/types.ts";
import type { ViewPoint } from "../../pdf/viewSpace.ts";
import { moveHandleTopLeft, pointInMoveHandle } from "../overlay/moveHandle.ts";
import type { GridSelection } from "./editorSessionTypes.ts";

export type BoundaryHit = {
  kind: "boundary";
  gridId: string;
  axis: "column" | "row";
  boundaryIndex: number;
};

export type InteriorHit = {
  kind: "interior";
  gridId: string;
  rowSpan: number;
  columnSpan: number;
};

export type MoveHandleHit = {
  kind: "move-handle";
  gridId: string;
};

export type HeaderHandleHit = {
  kind: "header-handle";
  gridId: string;
};

export type SelectHit =
  BoundaryHit | InteriorHit | MoveHandleHit | HeaderHandleHit;

type Scored<T> = { hit: T; distance: number; gridIndex: number };

function gridsOnPage(grids: Grid[], pageIndex: number): Grid[] {
  return grids.filter((grid) => grid.pageIndex === pageIndex);
}

/** Span index whose boundary interval contains `value` (half-open on the upper side). */
function spanIndexAt(value: number, boundaries: number[]): number | null {
  for (let index = 0; index < boundaries.length - 1; index++) {
    const lo = boundaries[index];
    const hi = boundaries[index + 1];
    if (value >= lo && value < hi) {
      return index;
    }
    if (index === boundaries.length - 2 && value === hi) {
      /* needed because the intervals considered by the previous if 
      statement are half-open on the upper side [lo, hi). 
      For the last interval, we need to consider a closed interval [lo, hi].
      */
      return index;
    }
  }
  return null;
}

function isStrictlyInsideOuterBbox(point: ViewPoint, grid: Grid): boolean {
  const xMin = grid.colBoundaries[0];
  const xMax = grid.colBoundaries[grid.colBoundaries.length - 1];
  const yMin = grid.rowBoundaries[0];
  const yMax = grid.rowBoundaries[grid.rowBoundaries.length - 1];
  return point.x > xMin && point.x < xMax && point.y > yMin && point.y < yMax;
}

/** Closest column or row boundary on one grid within `tolerance`, requiring
 * the point to lie along that line’s full span (± tolerance on the other axis).
 * When both axes match, the smaller perpendicular distance wins. */
function bestBoundaryHit(
  point: ViewPoint,
  grid: Grid,
  gridIndex: number,
  tolerance: number,
): Scored<BoundaryHit> | null {
  let best: Scored<BoundaryHit> | null = null;

  const yMin = grid.rowBoundaries[0];
  const yMax = grid.rowBoundaries[grid.rowBoundaries.length - 1];
  const xMin = grid.colBoundaries[0];
  const xMax = grid.colBoundaries[grid.colBoundaries.length - 1];

  for (
    let boundaryIndex = 0;
    boundaryIndex < grid.colBoundaries.length;
    boundaryIndex++
  ) {
    const x = grid.colBoundaries[boundaryIndex];
    const distance = Math.abs(point.x - x);
    if (distance > tolerance) {
      continue;
    }
    if (point.y < yMin - tolerance || point.y > yMax + tolerance) {
      continue;
    }
    const candidate: Scored<BoundaryHit> = {
      hit: {
        kind: "boundary",
        gridId: grid.id,
        axis: "column",
        boundaryIndex,
      },
      distance,
      gridIndex,
    };
    if (preferCandidate(candidate, best)) {
      best = candidate;
    }
  }

  for (
    let boundaryIndex = 0;
    boundaryIndex < grid.rowBoundaries.length;
    boundaryIndex++
  ) {
    const y = grid.rowBoundaries[boundaryIndex];
    const distance = Math.abs(point.y - y);
    if (distance > tolerance) {
      continue;
    }
    if (point.x < xMin - tolerance || point.x > xMax + tolerance) {
      continue;
    }
    const candidate: Scored<BoundaryHit> = {
      hit: {
        kind: "boundary",
        gridId: grid.id,
        axis: "row",
        boundaryIndex,
      },
      distance,
      gridIndex,
    };
    if (preferCandidate(candidate, best)) {
      best = candidate;
    }
  }

  return best;
}

/** Cell interior hit for one grid when the point is strictly inside the outer
 * bbox; returns row/column span indices from boundary intervals. */
function interiorHit(
  point: ViewPoint,
  grid: Grid,
  gridIndex: number,
): Scored<InteriorHit> | null {
  if (!isStrictlyInsideOuterBbox(point, grid)) {
    return null;
  }
  const rowSpan = spanIndexAt(point.y, grid.rowBoundaries);
  const columnSpan = spanIndexAt(point.x, grid.colBoundaries);
  if (rowSpan === null || columnSpan === null) {
    /* defensive. spanIndexAt can return null but this will never 
    happen for points strictly inside the outer bbox.
    */
    return null;
  }
  return {
    hit: {
      kind: "interior",
      gridId: grid.id,
      rowSpan,
      columnSpan,
    },
    distance: 0,
    gridIndex,
  };
}

/** Later grids in the array win when distance ties (same paint order). */
function preferCandidate<T>(
  candidate: Scored<T>,
  current: Scored<T> | null,
): boolean {
  if (current === null) {
    return true;
  }
  /* here we compare the distances within a small epsilon to 
  avoid floating point imprecision.
  */
  if (candidate.distance < current.distance - 1e-9) {
    return true;
  }
  if (candidate.distance > current.distance + 1e-9) {
    return false;
  }
  /* if the distances are equal, we prefer the item with the higher grid index
  (grid added later wins). 
  Note that when the grids are the same, we always keep current. */
  return candidate.gridIndex > current.gridIndex;
}

/** Prefer later grid when both hits are interior (equal distance zero). */
function preferInterior(
  candidate: Scored<InteriorHit>,
  current: Scored<InteriorHit> | null,
): boolean {
  if (current === null) {
    return true;
  }
  return candidate.gridIndex > current.gridIndex;
}

/** Span under a pointer when it lies inside the grid outer bbox. */
export function spanAtPoint(
  point: ViewPoint,
  grid: Grid,
): { rowSpan: number; columnSpan: number } | null {
  if (!isStrictlyInsideOuterBbox(point, grid)) {
    return null;
  }
  const rowSpan = spanIndexAt(point.y, grid.rowBoundaries);
  const columnSpan = spanIndexAt(point.x, grid.colBoundaries);
  if (rowSpan === null || columnSpan === null) {
    return null;
  }
  return { rowSpan, columnSpan };
}

function hitTestHeaderHandle(
  point: ViewPoint,
  grid: Grid,
  selection: GridSelection,
  handleSize: number,
  tolerance: number,
): boolean {
  if (selection.gridId !== grid.id) {
    return false;
  }
  const h = headerPrefixLength(grid.rowCategories);
  const yLine = grid.rowBoundaries[h];
  if (yLine === undefined) {
    return false;
  }
  const xLeft = grid.colBoundaries[0]!;
  const barLength = handleSize * 2;
  const outward = handleSize * 0.25;
  const ySlop = Math.max(tolerance, handleSize * 0.5);
  return (
    Math.abs(point.y - yLine) <= ySlop &&
    point.x >= xLeft - outward &&
    point.x <= xLeft + barLength
  );
}

function hitTestMoveHandle(
  point: ViewPoint,
  grid: Grid,
  handleSize: number,
  viewWidth: number,
  viewHeight: number,
): boolean {
  const xMin = grid.colBoundaries[0]!;
  const yMin = grid.rowBoundaries[0]!;
  const handle = moveHandleTopLeft(
    xMin,
    yMin,
    handleSize,
    viewWidth,
    viewHeight,
  );
  return pointInMoveHandle(point, handle);
}

/**
 * Select-tool hit test: move grip, header bar, boundaries, then cell interior.
 * `tolerance` is in view-space points (e.g. from `cssPixelsToViewPoints`).
 */
export function hitTestSelect(
  point: ViewPoint,
  grids: Grid[],
  pageIndex: number,
  tolerance: number,
  selection: GridSelection | null = null,
  handleSize = 0,
  viewWidth = Number.POSITIVE_INFINITY,
  viewHeight = Number.POSITIVE_INFINITY,
): SelectHit | null {
  const pageGrids = gridsOnPage(grids, pageIndex);

  if (selection && handleSize > 0) {
    const grid = pageGrids.find((entry) => entry.id === selection.gridId);
    if (
      grid &&
      hitTestMoveHandle(point, grid, handleSize, viewWidth, viewHeight)
    ) {
      return { kind: "move-handle", gridId: grid.id };
    }
    if (
      grid &&
      hitTestHeaderHandle(point, grid, selection, handleSize, tolerance)
    ) {
      return { kind: "header-handle", gridId: grid.id };
    }
  }

  let bestBoundary: Scored<BoundaryHit> | null = null;
  for (let gridIndex = 0; gridIndex < pageGrids.length; gridIndex++) {
    const scored = bestBoundaryHit(
      point,
      pageGrids[gridIndex],
      gridIndex,
      tolerance,
    );
    if (scored !== null && preferCandidate(scored, bestBoundary)) {
      bestBoundary = scored;
    }
  }
  if (bestBoundary !== null) {
    return bestBoundary.hit;
  }

  let bestInterior: Scored<InteriorHit> | null = null;
  for (let gridIndex = 0; gridIndex < pageGrids.length; gridIndex++) {
    const scored = interiorHit(point, pageGrids[gridIndex], gridIndex);
    if (scored !== null && preferInterior(scored, bestInterior)) {
      bestInterior = scored;
    }
  }
  return bestInterior?.hit ?? null;
}
