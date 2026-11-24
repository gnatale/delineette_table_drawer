import { headerPrefixLength } from "../../core/rowCategories.ts";
import { enumerateSegments } from "../../core/segments.ts";
import { segmentRefsEqual } from "../../core/validations.ts";
import type { Grid, GridStyle, Rect, SegmentRef } from "../../core/types.ts";
import type { GridSelection } from "../editor/editorSessionTypes.ts";
import type { BoundaryHit, SelectHit } from "../editor/hitTest.ts";
import { moveHandleTopLeft, type MoveHandleRect } from "./moveHandle.ts";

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

/** Whether a segment lies on the outer perimeter of a selected cell range. */
export function segmentIsOnSelectedRange(
  ref: SegmentRef,
  rowStart: number,
  rowEnd: number,
  columnStart: number,
  columnEnd: number,
): boolean {
  if (ref.axis === "vertical") {
    if (ref.columnIndex === columnStart) {
      return ref.rowIndex >= rowStart && ref.rowIndex <= rowEnd;
    }
    if (ref.columnIndex === columnEnd + 1) {
      return ref.rowIndex >= rowStart && ref.rowIndex <= rowEnd;
    }
    return false;
  }
  if (ref.rowIndex === rowStart) {
    return ref.columnIndex >= columnStart && ref.columnIndex <= columnEnd;
  }
  if (ref.rowIndex === rowEnd + 1) {
    return ref.columnIndex >= columnStart && ref.columnIndex <= columnEnd;
  }
  return false;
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
  /** Top-left move grip in view space. */
  moveHandle: MoveHandleRect | null;
  /** Small vertical segments on each column boundary, centered on the grid. */
  columnTicks: { x: number; y1: number; y2: number }[];
  /** Small horizontal segments on each row boundary, centered on the grid. */
  rowTicks: { y: number; x1: number; x2: number }[];
  /** Draggable header prefix control on the grid's left edge; omitted when unselected. */
  headerHandle: {
    y: number;
    xMin: number;
    xMax: number;
    thickness: number;
    prefix: number;
  } | null;
  /** Translucent fill over leading header rows; null when header prefix is empty. */
  headerBand: {
    xMin: number;
    yMin: number;
    xMax: number;
    yMax: number;
  } | null;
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

/** Drawable segment lines for one page (removed segments are omitted). */
export function paintSegments(
  grids: Grid[],
  pageIndex: number,
  selection: GridSelection | null = null,
): PaintedSegment[] {
  const active: PaintedSegment[] = [];

  for (const grid of gridsOnPage(grids, pageIndex)) {
    for (const segment of enumerateSegments(grid)) {
      if (isRemoved(grid, segment.ref)) {
        continue;
      }
      const selectedCellEdge =
        selection !== null &&
        selection.gridId === grid.id &&
        segmentIsOnSelectedRange(
          segment.ref,
          selection.rowStart,
          selection.rowEnd,
          selection.columnStart,
          selection.columnEnd,
        );
      active.push({
        key: segmentKey(grid.id, segment.ref),
        gridId: grid.id,
        x1: segment.x1,
        y1: segment.y1,
        x2: segment.x2,
        y2: segment.y2,
        removed: false,
        selectedCellEdge,
      });
    }
  }

  return active;
}

/** Outer bbox and midpoint ticks for the selected grid on this page. */
export function selectionChromeForPage(
  grids: Grid[],
  pageIndex: number,
  selection: GridSelection | null,
  handleSize: number = 0,
  viewWidth: number = Number.POSITIVE_INFINITY,
  viewHeight: number = Number.POSITIVE_INFINITY,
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
  const { rowStart, rowEnd, columnStart, columnEnd } = selection;
  const cellInRange =
    rowStart >= 0 &&
    rowEnd < rowSpanCount &&
    columnStart >= 0 &&
    columnEnd < columnSpanCount;
  const cellRect = cellInRange
    ? {
        xMin: grid.colBoundaries[columnStart],
        yMin: grid.rowBoundaries[rowStart],
        xMax: grid.colBoundaries[columnEnd + 1],
        yMax: grid.rowBoundaries[rowEnd + 1],
      }
    : null;
  const moveHandle =
    handleSize > 0
      ? moveHandleTopLeft(xMin, yMin, handleSize, viewWidth, viewHeight)
      : null;

  const prefix = headerPrefixLength(grid.rowCategories);
  const headerY = grid.rowBoundaries[prefix];
  const headerHandle =
    handleSize > 0 && headerY !== undefined
      ? {
          y: headerY,
          xMin: xMin,
          xMax: xMin + handleSize * 2,
          thickness: Math.max(4, handleSize * 0.5),
          prefix,
        }
      : null;
  const headerBand =
    prefix > 0 && headerY !== undefined
      ? {
          xMin,
          yMin,
          xMax,
          yMax: headerY,
        }
      : null;

  return {
    xMin,
    yMin,
    xMax,
    yMax,
    cellRect,
    moveHandle,
    columnTicks,
    rowTicks,
    headerHandle,
    headerBand,
  };
}

export type PointerHitHighlight = {
  kind: "boundary";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
} | null;

/** Line geometry for the preview stroke at the current pointer hit (if any). */
export function highlightForPointerHit(
  grids: Grid[],
  pointerHit: SelectHit | null,
): PointerHitHighlight {
  if (!pointerHit || pointerHit.kind !== "boundary") {
    return null;
  }
  return boundaryHighlightLine(grids, pointerHit);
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
