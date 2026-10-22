import { enumerateSegments } from "../../core/segments.ts";
import { segmentRefsEqual } from "../../core/validations.ts";
import type { Grid, GridStyle, Rect, SegmentRef } from "../../core/types.ts";
import type { GridSelection } from "../editor/editorSessionTypes.ts";
import type { BoundaryHit, SegmentHit, SelectHit } from "../editor/hitTest.ts";

export type PaintedSegment = {
  key: string;
  gridId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  removed: boolean;
  /** True when this edge bounds the selected cell (active segments only). */
  selectedCellEdge: boolean;
};

/** Whether a segment is one of the four edges of the cell at (rowSpan, columnSpan). */
export function segmentIsOnSelectedCell(
  ref: SegmentRef,
  rowSpan: number,
  columnSpan: number,
): boolean {
  if (ref.axis === "vertical") {
    return (
      ref.rowIndex === rowSpan &&
      (ref.columnIndex === columnSpan || ref.columnIndex === columnSpan + 1)
    );
  }
  return (
    ref.columnIndex === columnSpan &&
    (ref.rowIndex === rowSpan || ref.rowIndex === rowSpan + 1)
  );
}

/**
 * View-space decoration for the selected grid: outer bbox plus short ticks at
 * each row/column boundary midpoint. Rendered only when that grid is selected
 * on the page; not used for hit-testing.
 */
export type SelectionChrome = {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
  /** Selected cell interior; omitted when span indices are out of range. */
  cellRect: { xMin: number; yMin: number; xMax: number; yMax: number } | null;
  /** Small vertical segments on each column boundary, centered on the grid. */
  columnTicks: { x: number; y1: number; y2: number }[];
  /** Small horizontal segments on each row boundary, centered on the grid. */
  rowTicks: { y: number; x1: number; x2: number }[];
};

function segmentKey(gridId: string, ref: SegmentRef): string {
  return `${gridId}:${ref.axis}:${ref.rowIndex}:${ref.columnIndex}`;
}

function gridsOnPage(grids: Grid[], pageIndex: number): Grid[] {
  return grids.filter((grid) => grid.pageIndex === pageIndex);
}

function isRemoved(grid: Grid, ref: SegmentRef): boolean {
  return grid.removedSegments.some((entry) => segmentRefsEqual(entry, ref));
}

/** Segment lines for one page in paint order: active strokes, then removed (dashed). */
export function paintSegments(
  grids: Grid[],
  pageIndex: number,
  selection: GridSelection | null = null,
): { active: PaintedSegment[]; removed: PaintedSegment[] } {
  const active: PaintedSegment[] = [];
  const removed: PaintedSegment[] = [];

  for (const grid of gridsOnPage(grids, pageIndex)) {
    for (const segment of enumerateSegments(grid)) {
      const removedSegment = isRemoved(grid, segment.ref);
      const selectedCellEdge =
        selection !== null &&
        selection.gridId === grid.id &&
        !removedSegment &&
        segmentIsOnSelectedCell(
          segment.ref,
          selection.rowSpan,
          selection.columnSpan,
        );
      const painted: PaintedSegment = {
        key: segmentKey(grid.id, segment.ref),
        gridId: grid.id,
        x1: segment.x1,
        y1: segment.y1,
        x2: segment.x2,
        y2: segment.y2,
        removed: removedSegment,
        selectedCellEdge,
      };
      if (painted.removed) {
        removed.push(painted);
      } else {
        active.push(painted);
      }
    }
  }

  return { active, removed };
}

/** Outer bbox and midpoint ticks for the selected grid on this page. */
export function selectionChromeForPage(
  grids: Grid[],
  pageIndex: number,
  selection: GridSelection | null,
): SelectionChrome | null {
  if (!selection) {
    return null;
  }
  const grid = grids.find(
    (entry) => entry.id === selection.gridId && entry.pageIndex === pageIndex,
  );
  if (!grid) {
    return null;
  }

  const xMin = grid.colBoundaries[0];
  const xMax = grid.colBoundaries[grid.colBoundaries.length - 1];
  const yMin = grid.rowBoundaries[0];
  const yMax = grid.rowBoundaries[grid.rowBoundaries.length - 1];
  const yMid = (yMin + yMax) / 2;
  const xMid = (xMin + xMax) / 2;
  const tick = 4;

  const columnTicks = grid.colBoundaries.map((x) => ({
    x,
    y1: yMid - tick,
    y2: yMid + tick,
  }));
  const rowTicks = grid.rowBoundaries.map((y) => ({
    y,
    x1: xMid - tick,
    x2: xMid + tick,
  }));

  const rowSpanCount = grid.rowBoundaries.length - 1;
  const columnSpanCount = grid.colBoundaries.length - 1;
  const { rowSpan, columnSpan } = selection;
  const cellInRange =
    rowSpan >= 0 &&
    rowSpan < rowSpanCount &&
    columnSpan >= 0 &&
    columnSpan < columnSpanCount;
  const cellRect = cellInRange
    ? {
        xMin: grid.colBoundaries[columnSpan],
        yMin: grid.rowBoundaries[rowSpan],
        xMax: grid.colBoundaries[columnSpan + 1],
        yMax: grid.rowBoundaries[rowSpan + 1],
      }
    : null;

  return { xMin, yMin, xMax, yMax, cellRect, columnTicks, rowTicks };
}

export type PointerHitHighlight =
  | { kind: "boundary"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "segment"; x1: number; y1: number; x2: number; y2: number }
  | null;

/** Line geometry for the preview stroke at the current pointer hit (if any). */
export function highlightForPointerHit(
  grids: Grid[],
  pointerHit: SelectHit | SegmentHit | null,
): PointerHitHighlight {
  if (!pointerHit) {
    return null;
  }

  if (pointerHit.kind === "boundary") {
    return boundaryHighlightLine(grids, pointerHit);
  }
  if (pointerHit.kind === "segment") {
    return segmentHighlightLine(grids, pointerHit);
  }
  return null;
}

function boundaryHighlightLine(
  grids: Grid[],
  hit: BoundaryHit,
): PointerHitHighlight {
  const grid = grids.find((entry) => entry.id === hit.gridId);
  if (!grid) {
    return null;
  }
  const yMin = grid.rowBoundaries[0];
  const yMax = grid.rowBoundaries[grid.rowBoundaries.length - 1];
  const xMin = grid.colBoundaries[0];
  const xMax = grid.colBoundaries[grid.colBoundaries.length - 1];
  if (hit.axis === "column") {
    const x = grid.colBoundaries[hit.boundaryIndex];
    return { kind: "boundary", x1: x, y1: yMin, x2: x, y2: yMax };
  }
  const y = grid.rowBoundaries[hit.boundaryIndex];
  return { kind: "boundary", x1: xMin, y1: y, x2: xMax, y2: y };
}

function segmentHighlightLine(
  grids: Grid[],
  hit: SegmentHit,
): PointerHitHighlight {
  const grid = grids.find((entry) => entry.id === hit.gridId);
  if (!grid) {
    return null;
  }
  const match = enumerateSegments(grid).find((segment) =>
    segmentRefsEqual(segment.ref, hit.ref),
  );
  if (!match) {
    return null;
  }
  return {
    kind: "segment",
    x1: match.x1,
    y1: match.y1,
    x2: match.x2,
    y2: match.y2,
  };
}

/** Clamps a create-tool drag rect to the page and drops zero-area boxes. */
export function clampCreateRect(
  start: { x: number; y: number },
  end: { x: number; y: number },
  viewWidth: number,
  viewHeight: number,
): Rect | null {
  const xMin = Math.max(0, Math.min(start.x, end.x));
  const xMax = Math.min(viewWidth, Math.max(start.x, end.x));
  const yMin = Math.max(0, Math.min(start.y, end.y));
  const yMax = Math.min(viewHeight, Math.max(start.y, end.y));
  if (xMax <= xMin || yMax <= yMin) {
    return null;
  }
  return { xMin, xMax, yMin, yMax };
}

export function gridStyleStroke(style: GridStyle): {
  stroke: string;
  strokeWidth: number;
} {
  return { stroke: style.strokeColor, strokeWidth: style.strokeWidth };
}
