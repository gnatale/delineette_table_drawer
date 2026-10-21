import { MIN_BOUNDARY_GAP_PT, type Grid } from "../../core/types.ts";
import type { GridSelection } from "./editorSessionTypes.ts";

export type SpanActionFlags = {
  splitRowEnabled: boolean;
  splitColumnEnabled: boolean;
  removeRowEnabled: boolean;
  removeColumnEnabled: boolean;
};

function spanCount(boundaryCount: number): number {
  return boundaryCount - 1;
}

function spanIsSplittable(lo: number, hi: number): boolean {
  return hi - lo >= 2 * MIN_BOUNDARY_GAP_PT;
}

function gridForSelection(
  grids: Grid[],
  selection: GridSelection | null,
): Grid | null {
  if (!selection) {
    return null;
  }
  return grids.find((grid) => grid.id === selection.gridId) ?? null;
}

/** Toolbar enablement from current selection and grid geometry. */
export function spanActionEnablement(
  grids: Grid[],
  selection: GridSelection | null,
): SpanActionFlags {
  const grid = gridForSelection(grids, selection);
  if (!grid || !selection) {
    return {
      splitRowEnabled: false,
      splitColumnEnabled: false,
      removeRowEnabled: false,
      removeColumnEnabled: false,
    };
  }

  const rowSpans = spanCount(grid.rowBoundaries.length);
  const columnSpans = spanCount(grid.colBoundaries.length);
  const { rowSpan, columnSpan } = selection;

  const rowInRange = rowSpan >= 0 && rowSpan < rowSpans;
  const columnInRange = columnSpan >= 0 && columnSpan < columnSpans;

  let splitRowEnabled = false;
  if (rowInRange && rowSpans > 1) {
    const lo = grid.rowBoundaries[rowSpan];
    const hi = grid.rowBoundaries[rowSpan + 1];
    splitRowEnabled = spanIsSplittable(lo, hi);
  }

  let splitColumnEnabled = false;
  if (columnInRange && columnSpans > 1) {
    const lo = grid.colBoundaries[columnSpan];
    const hi = grid.colBoundaries[columnSpan + 1];
    splitColumnEnabled = spanIsSplittable(lo, hi);
  }

  return {
    splitRowEnabled,
    splitColumnEnabled,
    removeRowEnabled: rowInRange && rowSpans > 1,
    removeColumnEnabled: columnInRange && columnSpans > 1,
  };
}
