import { segmentRefsEqual } from "./validations.ts";
import type { Grid, GridSegment } from "./types.ts";

/** Every legal segment on the grid, including outer borders. */
export function enumerateSegments(grid: Grid): GridSegment[] {
  const { colBoundaries, rowBoundaries } = grid;
  const segments: GridSegment[] = [];

  for (let columnIndex = 0; columnIndex < colBoundaries.length; columnIndex++) {
    const x = colBoundaries[columnIndex];
    for (let rowIndex = 0; rowIndex < rowBoundaries.length - 1; rowIndex++) {
      const y1 = rowBoundaries[rowIndex];
      const y2 = rowBoundaries[rowIndex + 1];
      segments.push({
        ref: { axis: "vertical", rowIndex, columnIndex },
        x1: x,
        y1,
        x2: x,
        y2,
      });
    }
  }

  for (let rowIndex = 0; rowIndex < rowBoundaries.length; rowIndex++) {
    const y = rowBoundaries[rowIndex];
    for (
      let columnIndex = 0;
      columnIndex < colBoundaries.length - 1;
      columnIndex++
    ) {
      const x1 = colBoundaries[columnIndex];
      const x2 = colBoundaries[columnIndex + 1];
      segments.push({
        ref: { axis: "horizontal", rowIndex, columnIndex },
        x1,
        y1: y,
        x2,
        y2: y,
      });
    }
  }

  return segments;
}

/** Returns all segments that are not marked for removal. */
export function drawableSegments(grid: Grid): GridSegment[] {
  const removed = grid.removedSegments;
  return enumerateSegments(grid).filter(
    (segment) => !removed.some((ref) => segmentRefsEqual(ref, segment.ref)),
  );
}
