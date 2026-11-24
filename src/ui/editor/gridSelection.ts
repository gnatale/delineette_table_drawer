import {
  singleCellRangeFromSpan,
  mergedGroupAt,
  type CellRange,
} from "../../core/index.ts";
import type { Grid } from "../../core/types.ts";
import type { GridSelection } from "./editorSessionTypes.ts";

/** Selection after a plain click: merged rectangle or a single cell. */
export function selectionForCellClick(
  grid: Grid,
  rowSpan: number,
  columnSpan: number,
): GridSelection {
  const group = mergedGroupAt(grid, rowSpan, columnSpan);
  const range: CellRange =
    group ?? singleCellRangeFromSpan(rowSpan, columnSpan);
  return {
    gridId: grid.id,
    ...range,
  };
}

/** Rectangle spanned by an anchor cell and a target cell (inclusive). */
export function selectionRangeBetween(
  gridId: string,
  anchorRow: number,
  anchorColumn: number,
  targetRow: number,
  targetColumn: number,
): GridSelection {
  return {
    gridId,
    rowStart: Math.min(anchorRow, targetRow),
    rowEnd: Math.max(anchorRow, targetRow),
    columnStart: Math.min(anchorColumn, targetColumn),
    columnEnd: Math.max(anchorColumn, targetColumn),
  };
}

/** Extends an anchor range to include the target cell span (inclusive). */
export function selectionRangeFromAnchor(
  gridId: string,
  anchor: CellRange,
  targetRow: number,
  targetColumn: number,
): GridSelection {
  return {
    gridId,
    rowStart: Math.min(anchor.rowStart, targetRow),
    rowEnd: Math.max(anchor.rowEnd, targetRow),
    columnStart: Math.min(anchor.columnStart, targetColumn),
    columnEnd: Math.max(anchor.columnEnd, targetColumn),
  };
}
