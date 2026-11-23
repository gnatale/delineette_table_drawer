import {
  FoldHorizontal,
  FoldVertical,
  GripVertical,
  MousePointer2,
  SquareSplitHorizontal,
  SquareSplitVertical,
  Table2,
  TableCellsMerge,
  TableCellsSplit,
  Trash2,
  WandSparkles,
} from "lucide-react";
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
import { IconButton } from "../shared/IconButton.tsx";
import type { GridPanelOffset } from "./gridPanelPosition.ts";
import { useGridPanelPosition } from "./useGridPanelPosition.ts";
import "./GridPanel.css";

const GRID_PANEL_ICON_SIZE = 16;

const GRID_PANEL_ACTION_LABELS = {
  mergeCells: "Merge selected cells",
  unmergeCells: "Unmerge selected cells",
  splitRow: "Split selected row",
  splitColumn: "Split selected columns",
  deleteRow: "Delete selected row",
  deleteColumn: "Delete selected column",
  applySimilarTables: "Apply grid to similar tables",
  deleteGrid: "Delete selected grid",
} as const;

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
    label: "Create",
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
  const showActions =
    tool === "create" ||
    (tool === "select" && grid != null && selection != null);
  const actionsLocked = tool === "create";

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
      <div className="grid-panel-tools">
        <div
          className="grid-panel-tools__modes"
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
        <button
          type="button"
          className="grid-panel-tool"
          aria-label={GRID_PANEL_ACTION_LABELS.applySimilarTables}
          title={GRID_PANEL_ACTION_LABELS.applySimilarTables}
          disabled={actionsLocked || grid == null || applyingSimilarTables}
          data-panel-action="apply-similar-tables"
          onClick={() => {
            void onApplySimilarTables();
          }}
        >
          <WandSparkles aria-hidden size={GRID_PANEL_ICON_SIZE} />
          Apply
        </button>
      </div>
      {showActions ? (
        <div className="grid-panel-actions">
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.mergeCells}
            title={GRID_PANEL_ACTION_LABELS.mergeCells}
            disabled={
              actionsLocked ||
              grid == null ||
              range == null ||
              !canMergeCells(grid, range)
            }
            data-panel-action="merge-cells"
            onClick={onMergeCells}
          >
            <TableCellsMerge aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.unmergeCells}
            title={GRID_PANEL_ACTION_LABELS.unmergeCells}
            disabled={
              actionsLocked ||
              grid == null ||
              range == null ||
              !canUnmergeCells(grid, range)
            }
            data-panel-action="unmerge-cells"
            onClick={onUnmergeCells}
          >
            <TableCellsSplit aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.splitRow}
            title={GRID_PANEL_ACTION_LABELS.splitRow}
            disabled={actionsLocked || !canSplitRow}
            data-panel-action="split-row"
            onClick={onSplitRow}
          >
            <SquareSplitVertical aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.splitColumn}
            title={GRID_PANEL_ACTION_LABELS.splitColumn}
            disabled={actionsLocked || !canSplitColumn}
            data-panel-action="split-column"
            onClick={onSplitColumn}
          >
            <SquareSplitHorizontal aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.deleteRow}
            title={GRID_PANEL_ACTION_LABELS.deleteRow}
            disabled={actionsLocked || !canRemoveRow}
            data-panel-action="remove-row"
            onClick={onRemoveRow}
          >
            <FoldVertical aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label={GRID_PANEL_ACTION_LABELS.deleteColumn}
            title={GRID_PANEL_ACTION_LABELS.deleteColumn}
            disabled={actionsLocked || !canRemoveColumn}
            data-panel-action="remove-column"
            onClick={onRemoveColumn}
          >
            <FoldHorizontal aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
          <span className="grid-panel-actions__separator" aria-hidden="true" />
          <IconButton
            variant="danger"
            aria-label={GRID_PANEL_ACTION_LABELS.deleteGrid}
            title={GRID_PANEL_ACTION_LABELS.deleteGrid}
            disabled={actionsLocked}
            data-panel-action="delete-grid"
            onClick={onDeleteGrid}
          >
            <Trash2 aria-hidden size={GRID_PANEL_ICON_SIZE} />
          </IconButton>
        </div>
      ) : null}
    </div>
  );
}
