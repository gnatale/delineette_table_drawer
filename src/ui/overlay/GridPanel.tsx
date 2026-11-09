import { Trash2 } from "lucide-react";

import type { Grid, ViewSize } from "../../core/types.ts";
import type { GridSelection } from "../editor/editorSessionTypes.ts";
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
  onDeleteGrid: () => void;
};

/** Span and delete actions for the single selected grid (Select tool only). */
export function GridPanel({
  grid,
  selection,
  viewSize,
  onSplitRow,
  onSplitColumn,
  onRemoveRow,
  onRemoveColumn,
  onDeleteGrid,
}: GridPanelProps) {
  const left = grid.colBoundaries[0];
  const bottom = grid.rowBoundaries[grid.rowBoundaries.length - 1];
  const rowCount = grid.rowBoundaries.length - 1;
  const columnCount = grid.colBoundaries.length - 1;

  return (
    <div
      className="grid-panel"
      style={{
        left: `${(left / viewSize.viewWidth) * 100}%`,
        top: `${(bottom / viewSize.viewHeight) * 100}%`,
      }}
      data-grid-panel={grid.id}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    >
      <span className="grid-panel-label">
        row {selection.rowSpan + 1}, column {selection.columnSpan + 1}
      </span>
      <button
        type="button"
        className="grid-panel-button"
        title="Split the selected row at its midpoint"
        data-panel-action="split-row"
        onClick={onSplitRow}
      >
        Split row
      </button>
      <button
        type="button"
        className="grid-panel-button"
        title="Split the selected column at its midpoint"
        data-panel-action="split-column"
        onClick={onSplitColumn}
      >
        Split column
      </button>
      <button
        type="button"
        className="grid-panel-button"
        title="Remove a row: merges it with a neighbour"
        disabled={rowCount < 2}
        data-panel-action="remove-row"
        onClick={onRemoveRow}
      >
        Remove row
      </button>
      <button
        type="button"
        className="grid-panel-button"
        title="Remove a column: merges it with a neighbour"
        disabled={columnCount < 2}
        data-panel-action="remove-column"
        onClick={onRemoveColumn}
      >
        Remove column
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
  );
}
