import type { Grid } from "../../core/types.ts";
import type { GridSelection } from "./editorSessionTypes.ts";

function clampIndex(value: number, maxInclusive: number): number {
  return Math.min(maxInclusive, Math.max(0, value));
}

/** Drops selection when the grid is missing; clamps span indices to the grid. */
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

  const rowSpan = clampIndex(selection.rowSpan, maxRowSpan);
  const columnSpan = clampIndex(selection.columnSpan, maxColumnSpan);
  if (rowSpan === selection.rowSpan && columnSpan === selection.columnSpan) {
    return selection;
  }
  return { gridId: selection.gridId, rowSpan, columnSpan };
}
