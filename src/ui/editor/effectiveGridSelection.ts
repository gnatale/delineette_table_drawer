import type { Grid } from "../../core/types.ts";
import type { GridSelection } from "./editorSessionTypes.ts";

function clampIndex(value: number, maxInclusive: number): number {
  return Math.min(maxInclusive, Math.max(0, value));
}

/** Drops selection when the grid is missing; clamps span indexes to the grid. */
export function effectiveGridSelection(
  grids: Grid[],
  selection: GridSelection | null,
): GridSelection | null {
  if (!selection) {
    return null;
  }
  const grid = grids.find((entry) => entry.id === selection.gridId);
  if (!grid) {
    return null;
  }

  const maxRowSpan = grid.rowBoundaries.length - 2;
  const maxColumnSpan = grid.colBoundaries.length - 2;
  if (maxRowSpan < 0 || maxColumnSpan < 0) {
    return null;
  }

  const rowStart = clampIndex(selection.rowStart, maxRowSpan);
  const rowEnd = clampIndex(selection.rowEnd, maxRowSpan);
  const columnStart = clampIndex(selection.columnStart, maxColumnSpan);
  const columnEnd = clampIndex(selection.columnEnd, maxColumnSpan);
  const ordered: GridSelection = {
    gridId: selection.gridId,
    rowStart: Math.min(rowStart, rowEnd),
    rowEnd: Math.max(rowStart, rowEnd),
    columnStart: Math.min(columnStart, columnEnd),
    columnEnd: Math.max(columnStart, columnEnd),
  };
  if (
    ordered.rowStart === selection.rowStart &&
    ordered.rowEnd === selection.rowEnd &&
    ordered.columnStart === selection.columnStart &&
    ordered.columnEnd === selection.columnEnd
  ) {
    return selection;
  }
  return ordered;
}
