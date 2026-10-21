import { enumerateSegments } from "../../core/segments.ts";
import type { Grid, SegmentRef } from "../../core/types.ts";
import type { ViewPoint } from "../../pdf/viewSpace.ts";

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

export type SegmentHit = {
  kind: "segment";
  gridId: string;
  ref: SegmentRef;
};

export type SelectHit = BoundaryHit | InteriorHit;

type Scored<T> = { hit: T; distance: number; gridIndex: number };

/** Euclidean distance from a point to a finite line segment. */
function distancePointToSegment(
  point: ViewPoint,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) {
    return Math.hypot(point.x - x1, point.y - y1);
  }
  /* This formula calculates the projection of the view point onto the 
  line where the segment is located as a fraction of the segment's length (t). 
  It can be derived by considering the scalar product between the vector 
  from the segment's start to the view point and the segment's unit vector. 
  */
  let t = ((point.x - x1) * dx + (point.y - y1) * dy) / lengthSq;
  /* Clamp the projection to the segment's endpoints. */
  t = Math.max(0, Math.min(1, t));
  /* Calculate the closest point on the segment. */
  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;
  return Math.hypot(point.x - closestX, point.y - closestY);
}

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

/**
 * Select-tool hit test: full row/column boundaries before cell interior.
 * `tolerance` is in view-space points (e.g. from `cssPixelsToViewPoints`).
 */
export function hitTestSelect(
  point: ViewPoint,
  grids: Grid[],
  pageIndex: number,
  tolerance: number,
): SelectHit | null {
  const pageGrids = gridsOnPage(grids, pageIndex);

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

/**
 * Closest grid segment on the page, including removed segments so they can
 * be restored. Later grids win distance ties.
 */
export function hitTestSegment(
  point: ViewPoint,
  grids: Grid[],
  pageIndex: number,
  tolerance: number,
): SegmentHit | null {
  const pageGrids = gridsOnPage(grids, pageIndex);
  let best: Scored<SegmentHit> | null = null;

  for (let gridIndex = 0; gridIndex < pageGrids.length; gridIndex++) {
    const grid = pageGrids[gridIndex];
    for (const segment of enumerateSegments(grid)) {
      const distance = distancePointToSegment(
        point,
        segment.x1,
        segment.y1,
        segment.x2,
        segment.y2,
      );
      if (distance > tolerance) {
        continue;
      }
      const candidate: Scored<SegmentHit> = {
        hit: {
          kind: "segment",
          gridId: grid.id,
          ref: segment.ref,
        },
        distance,
        gridIndex,
      };
      if (preferCandidate(candidate, best)) {
        best = candidate;
      }
    }
  }

  return best?.hit ?? null;
}
