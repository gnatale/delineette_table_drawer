import { GripVertical, Trash2 } from "lucide-react";
import type { RefObject } from "react";

import {
  canMergeCells,
  canUnmergeCells,
  type CellRange,
} from "../../core/index.ts";
import type { Grid } from "../../core/types.ts";
import type { GridSelection } from "../editor/editorSessionTypes.ts";
import type { GridPanelOffset } from "./gridPanelPosition.ts";
import { useGridPanelPosition } from "./useGridPanelPosition.ts";
import "./GridPanel.css";

const GRID_PANEL_ICON_SIZE = 14;

type GridPanelProps = {
  scrollRef: RefObject<HTMLElement | null>;
  grid: Grid;
  selection: GridSelection;
  userOffset: GridPanelOffset | null;
  onUserOffset: (offset: GridPanelOffset) => void;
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
  scrollRef,
  grid,
  selection,
  userOffset,
  onUserOffset,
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
  const {
    panelRef,
    fixedStyle,
    onGripPointerDown,
    onGripPointerMove,
    onGripPointerUp,
    onGripPointerCancel,
  } = useGridPanelPosition({
    scrollRef,
    userOffset,
    onUserOffset,
    measureKey: `${grid.id}:${label}`,
  });

  return (
    <div
      ref={panelRef}
      className="grid-panel"
      data-grid-panel={grid.id}
      style={{
        position: "fixed",
        left: fixedStyle.left,
        top: fixedStyle.top,
        zIndex: 15,
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    >
      <button
        type="button"
        className="grid-panel-grip"
        aria-label="Move panel"
        onPointerDown={onGripPointerDown}
        onPointerMove={onGripPointerMove}
        onPointerUp={onGripPointerUp}
        onPointerCancel={onGripPointerCancel}
      >
        <GripVertical aria-hidden size={GRID_PANEL_ICON_SIZE} />
      </button>
      <span className="grid-panel-label">{label}</span>
      <div className="grid-panel-actions">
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
          className="grid-panel-button grid-panel-button--danger"
          aria-label="Delete grid"
          title="Delete grid"
          data-panel-action="delete-grid"
          onClick={onDeleteGrid}
        >
          <Trash2 aria-hidden size={GRID_PANEL_ICON_SIZE} />
          Delete
        </button>
      </div>
    </div>
  );
}
