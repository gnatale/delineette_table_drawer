import { GripVertical, MousePointer2, Table2, Trash2 } from "lucide-react";
import type { RefObject } from "react";

import {
  canMergeCells,
  canUnmergeCells,
  type CellRange,
} from "../../core/index.ts";
import type { Grid } from "../../core/types.ts";
import type {
  EditorTool,
  GridSelection,
} from "../editor/editorSessionTypes.ts";
import type { GridPanelOffset } from "./gridPanelPosition.ts";
import { useGridPanelPosition } from "./useGridPanelPosition.ts";
import "./GridPanel.css";

const GRID_PANEL_ICON_SIZE = 14;

const GRID_TOOLS: {
  mode: EditorTool;
  label: string;
  title: string;
  icon: typeof MousePointer2;
}[] = [
  {
    mode: "select",
    label: "Select",
    title: "Select, move and resize grids",
    icon: MousePointer2,
  },
  {
    mode: "create",
    label: "Create grid",
    title: "Drag a table bounding box to create a grid",
    icon: Table2,
  },
];

type GridPanelProps = {
  scrollRef: RefObject<HTMLElement | null>;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  grid: Grid | null;
  selection: GridSelection | null;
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

/** Floating tool switcher and grid edit actions for the open document. */
export function GridPanel({
  scrollRef,
  tool,
  onToolChange,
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
  const showActions = tool === "select" && grid != null && selection != null;

  const rowCount = grid ? grid.rowBoundaries.length - 1 : 0;
  const columnCount = grid ? grid.colBoundaries.length - 1 : 0;
  const range = selection != null ? selectionRange(selection) : null;
  const canSplitRow =
    selection != null && selection.rowStart === selection.rowEnd;
  const canSplitColumn =
    selection != null && selection.columnStart === selection.columnEnd;
  const canRemoveRow = canSplitRow && rowCount >= 2;
  const canRemoveColumn = canSplitColumn && columnCount >= 2;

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
    measureKey: `${tool}:${grid?.id ?? "none"}:${showActions ? "actions" : "tools"}`,
  });

  return (
    <div
      ref={panelRef}
      className="grid-panel"
      data-grid-panel=""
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
      <div
        className="grid-panel-tools"
        role="radiogroup"
        aria-label="Editing tool"
      >
        {GRID_TOOLS.map(({ mode, label, title, icon: ToolIcon }) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={tool === mode}
            title={title}
            className={`grid-panel-tool${tool === mode ? " grid-panel-tool--active" : ""}`}
            onClick={() => onToolChange(mode)}
            data-tool={mode}
          >
            <ToolIcon aria-hidden size={GRID_PANEL_ICON_SIZE} />
            {label}
          </button>
        ))}
      </div>
      {showActions && grid && selection && range ? (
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
      ) : null}
    </div>
  );
}
