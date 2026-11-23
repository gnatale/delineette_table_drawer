import { rowCategoriesAfterRowSplit } from "./rowCategories.ts";
import { suggestGridFromText } from "./suggestGrid.ts";
import type { DragBoundaryAxis } from "./geometry.ts";
import type { Grid, Rect, SegmentRef, TextRun } from "./types.ts";

function isOuterBoundaryIndex(
  boundaryIndex: number,
  boundaryCount: number,
): boolean {
  return boundaryIndex === 0 || boundaryIndex === boundaryCount - 1;
}

function spanIndexForOuterBoundary(
  boundaryIndex: number,
  boundaryCount: number,
): number {
  return boundaryIndex === 0 ? 0 : boundaryCount - 2;
}

function assertOuterBoundaryIndex(
  boundaryIndex: number,
  boundaryCount: number,
  axis: DragBoundaryAxis,
): void {
  if (!isOuterBoundaryIndex(boundaryIndex, boundaryCount)) {
    throw new RangeError(
      `subdivideDraggedOuterSpan: boundaryIndex ${boundaryIndex} is not an outer ${axis} edge (count ${boundaryCount})`,
    );
  }
}

/** Clips the outer span that an edge drag resized; passes full grid extent on the other axis. */
function outerSpanBbox(
  grid: Grid,
  axis: DragBoundaryAxis,
  boundaryIndex: number,
): Rect {
  const { colBoundaries, rowBoundaries } = grid;
  if (axis === "row") {
    const span =
      boundaryIndex === 0
        ? { yMin: rowBoundaries[0]!, yMax: rowBoundaries[1]! }
        : {
            yMin: rowBoundaries[rowBoundaries.length - 2]!,
            yMax: rowBoundaries[rowBoundaries.length - 1]!,
          };
    return {
      xMin: colBoundaries[0]!,
      xMax: colBoundaries[colBoundaries.length - 1]!,
      ...span,
    };
  }
  const span =
    boundaryIndex === 0
      ? { xMin: colBoundaries[0]!, xMax: colBoundaries[1]! }
      : {
          xMin: colBoundaries[colBoundaries.length - 2]!,
          xMax: colBoundaries[colBoundaries.length - 1]!,
        };
  return {
    yMin: rowBoundaries[0]!,
    yMax: rowBoundaries[rowBoundaries.length - 1]!,
    ...span,
  };
}

function insertInternalsBeforeLast(
  boundaries: number[],
  internals: number[],
): number[] {
  if (internals.length === 0) {
    return boundaries;
  }
  const edge = boundaries[boundaries.length - 1]!;
  return [...boundaries.slice(0, -1), ...internals, edge];
}

function insertInternalsAfterFirst(
  boundaries: number[],
  internals: number[],
): number[] {
  if (internals.length === 0) {
    return boundaries;
  }
  const edge = boundaries[0]!;
  return [edge, ...internals, ...boundaries.slice(1)];
}

function remapRemovedSegmentsForRowInsert(
  removedSegments: SegmentRef[],
  spanIndex: number,
  insertCount: number,
): SegmentRef[] {
  if (insertCount === 0) {
    return removedSegments;
  }
  let changed = false;
  const mapped = removedSegments.map((ref) => {
    if (ref.rowIndex > spanIndex) {
      changed = true;
      return { ...ref, rowIndex: ref.rowIndex + insertCount };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

function remapRemovedSegmentsForColumnInsert(
  removedSegments: SegmentRef[],
  spanIndex: number,
  insertCount: number,
): SegmentRef[] {
  if (insertCount === 0) {
    return removedSegments;
  }
  let changed = false;
  const mapped = removedSegments.map((ref) => {
    if (ref.columnIndex > spanIndex) {
      changed = true;
      return { ...ref, columnIndex: ref.columnIndex + insertCount };
    }
    return ref;
  });
  return changed ? mapped : removedSegments;
}

function rowCategoriesAfterMultipleSplits(
  gridRowCategories: string[][],
  spanIndex: number,
  insertCount: number,
): string[][] {
  let categories = gridRowCategories;
  for (let i = 0; i < insertCount; i++) {
    categories = rowCategoriesAfterRowSplit(categories, spanIndex + i);
  }
  return categories;
}

function internalsForAxis(
  suggested:
    | { ok: true; colBoundaries: number[]; rowBoundaries: number[] }
    | { ok: false },
  axis: DragBoundaryAxis,
): number[] {
  if (!suggested.ok) {
    return [];
  }
  const boundaries =
    axis === "row" ? suggested.rowBoundaries : suggested.colBoundaries;
  return boundaries.slice(1, -1);
}

/**
 * After an outer-edge drag, subdivides the resized span using text boundaries
 * on the dragged axis only. `boundaryIndex` must be the first or last entry on
 * that axis; internal indices throw. Returns the same grid when suggestion
 * yields no internal boundaries. Remaps `removedSegments` and `rowCategories`
 * when new row spans are inserted.
 */
export function subdivideDraggedOuterSpan(
  grid: Grid,
  axis: DragBoundaryAxis,
  boundaryIndex: number,
  items: readonly TextRun[],
): Grid {
  const boundaries = axis === "row" ? grid.rowBoundaries : grid.colBoundaries;
  assertOuterBoundaryIndex(boundaryIndex, boundaries.length, axis);

  const bbox = outerSpanBbox(grid, axis, boundaryIndex);
  const suggested = suggestGridFromText(items, bbox);
  const internals = internalsForAxis(suggested, axis);
  if (internals.length === 0) {
    return grid;
  }

  const spanIndex = spanIndexForOuterBoundary(boundaryIndex, boundaries.length);
  const atFirstEdge = boundaryIndex === 0;

  if (axis === "row") {
    const rowBoundaries = atFirstEdge
      ? insertInternalsAfterFirst(grid.rowBoundaries, internals)
      : insertInternalsBeforeLast(grid.rowBoundaries, internals);
    const removedSegments = remapRemovedSegmentsForRowInsert(
      grid.removedSegments,
      spanIndex,
      internals.length,
    );
    const rowCategories = rowCategoriesAfterMultipleSplits(
      grid.rowCategories,
      spanIndex,
      internals.length,
    );

    const next: Grid = { ...grid, rowBoundaries };
    if (removedSegments !== grid.removedSegments) {
      next.removedSegments = removedSegments;
    }
    if (rowCategories !== grid.rowCategories) {
      next.rowCategories = rowCategories;
    }
    return next;
  }

  const colBoundaries = atFirstEdge
    ? insertInternalsAfterFirst(grid.colBoundaries, internals)
    : insertInternalsBeforeLast(grid.colBoundaries, internals);
  const removedSegments = remapRemovedSegmentsForColumnInsert(
    grid.removedSegments,
    spanIndex,
    internals.length,
  );

  if (removedSegments === grid.removedSegments) {
    return { ...grid, colBoundaries };
  }
  return { ...grid, colBoundaries, removedSegments };
}
