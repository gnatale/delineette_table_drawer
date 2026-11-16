import { Trash2 } from "lucide-react";

import {
  canMergeCells,
  canUnmergeCells,
  type CellRange,
} from "../../core/index.ts";
import type { Grid, ViewSize } from "../../core/types.ts";
import type { GridSelection } from "../editor/editorSessionTypes.ts";
import { useGridPanelAnchor } from "./useGridPanelAnchor.ts";
import "./GridPanel.css";

const GRID_PANEL_ICON_SIZE = 14;

type GridPanelProps = {
  grid: Grid;
  selection: GridSelection;
  viewSize: ViewSize;
  onSplitRow: () => void;
  onSplitColumn: () => void;
  onRemoveRow: () => void;
  onRemoveColumn: () => void;
  onMergeCells: () => void;
  onUnmergeCells: () => void;
  onDeleteGrid: () => void;
  onApplySimilarTables: () => void;
  applyingSimilarTables: boolean;
};

function selectionRange(selection: GridSelection): CellRange {
  return {
    rowStart: selection.rowStart,
    rowEnd: selection.rowEnd,
    columnStart: selection.columnStart,
    columnEnd: selection.columnEnd,
  };
}

function selectionLabel(selection: GridSelection): string {
  const singleCell =
    selection.rowStart === selection.rowEnd &&
    selection.columnStart === selection.columnEnd;
  if (singleCell) {
    return `row ${selection.rowStart + 1}, column ${selection.columnStart + 1}`;
  }
  return `rows ${selection.rowStart + 1}–${selection.rowEnd + 1}, columns ${selection.columnStart + 1}–${selection.columnEnd + 1}`;
}

/** Span and delete actions for the single selected grid (Select tool only). */
export function GridPanel({
  grid,
  selection,
  viewSize,
  onSplitRow,
  onSplitColumn,
  onRemoveRow,
  onRemoveColumn,
  onMergeCells,
  onUnmergeCells,
  onDeleteGrid,
  onApplySimilarTables,
  applyingSimilarTables,
}: GridPanelProps) {
  const rowCount = grid.rowBoundaries.length - 1;
  const columnCount = grid.colBoundaries.length - 1;
  const range = selectionRange(selection);
  const canSplitRow = selection.rowStart === selection.rowEnd;
  const canSplitColumn = selection.columnStart === selection.columnEnd;
  const canRemoveRow = canSplitRow && rowCount >= 2;
  const canRemoveColumn = canSplitColumn && columnCount >= 2;

  const label = selectionLabel(selection);
  const { panelRef, anchorStyle } = useGridPanelAnchor(grid, viewSize, label);

  return (
    <div
      className="grid-panel-anchor"
      style={anchorStyle}
      data-grid-panel-anchor={grid.id}
    >
      <div className="grid-panel-anchor__spacer" aria-hidden />
      <div
        ref={panelRef}
        className="grid-panel"
        data-grid-panel={grid.id}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
      >
        <span className="grid-panel-label">{label}</span>
        <button
          type="button"
          className="grid-panel-button"
          title="Remove the lines inside the selection to form one cell. Unavailable when that would not be a rectangle."
          disabled={!canMergeCells(grid, range)}
          data-panel-action="merge-cells"
          onClick={onMergeCells}
        >
          Merge cells
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Restore the lines inside this merged cell"
          disabled={!canUnmergeCells(grid, range)}
          data-panel-action="unmerge-cells"
          onClick={onUnmergeCells}
        >
          Unmerge cells
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Split the selected row at its midpoint"
          disabled={!canSplitRow}
          data-panel-action="split-row"
          onClick={onSplitRow}
        >
          Split row
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Split the selected column at its midpoint"
          disabled={!canSplitColumn}
          data-panel-action="split-column"
          onClick={onSplitColumn}
        >
          Split column
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Delete the selected row across the grid"
          disabled={!canRemoveRow}
          data-panel-action="remove-row"
          onClick={onRemoveRow}
        >
          Remove row
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Delete the selected column across the grid"
          disabled={!canRemoveColumn}
          data-panel-action="remove-column"
          onClick={onRemoveColumn}
        >
          Remove column
        </button>
        <button
          type="button"
          className="grid-panel-button"
          title="Search other pages with the same width and add matching table grids"
          disabled={applyingSimilarTables}
          data-panel-action="apply-similar-tables"
          onClick={() => {
            void onApplySimilarTables();
          }}
        >
          Apply grid to similar tables
        </button>
        <button
          type="button"
          className="grid-panel-button grid-panel-button--danger grid-panel-button--icon"
          aria-label="Delete grid"
          title="Delete grid"
          data-panel-action="delete-grid"
          onClick={onDeleteGrid}
        >
          <Trash2 aria-hidden size={GRID_PANEL_ICON_SIZE} />
        </button>
      </div>
    </div>
  );
}
