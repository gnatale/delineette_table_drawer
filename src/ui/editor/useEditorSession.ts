import { useCallback, useMemo, useState, type ChangeEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import {
  createGrid,
  createUniformGrid,
  deleteGrid,
  dragBoundary,
  moveGrid,
  removeColumnSpan,
  removeRowSpan,
  splitColumnSpan,
  splitRowSpan,
  toggleSegment,
  type CreateGridInput,
  type CreateGridResult,
  type CreateUniformGridInput,
  type CreateUniformGridResult,
  type DragBoundaryAxis,
  type EditorState,
  type Grid,
  type SegmentRef,
  type ToggleSegmentResult,
  type ViewSize,
} from "../../core/index.ts";
import {
  editorStateForPageCount,
  emptyEditorState,
  replaceGridInState,
} from "./editorSessionState.ts";
import type { EditorTool, GridSelection } from "./editorSessionTypes.ts";
import { spanActionEnablement } from "./spanActionEnablement.ts";

export type { EditorTool, GridSelection } from "./editorSessionTypes.ts";

const DEFAULT_INITIAL_ROWS = 3;
const DEFAULT_INITIAL_COLUMNS = 3;

function parseUniformCount(raw: string): number | null {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return null;
  }
  return parsed;
}

export function useEditorSession(document: PDFDocumentProxy | null) {
  const [editorState, setEditorState] = useState<EditorState>(emptyEditorState);
  const [tool, setTool] = useState<EditorTool>("select");
  const [suggestFromText, setSuggestFromText] = useState(true);
  const [initialRows, setInitialRows] = useState(DEFAULT_INITIAL_ROWS);
  const [initialColumns, setInitialColumns] = useState(DEFAULT_INITIAL_COLUMNS);
  const [selection, setSelection] = useState<GridSelection | null>(null);
  const [openDocument, setOpenDocument] = useState(document);

  if (document !== openDocument) {
    setOpenDocument(document);
    setEditorState(
      document
        ? editorStateForPageCount(document.numPages)
        : emptyEditorState(),
    );
    setSelection(null);
  }

  /* This is defined because a selection may refer to a grid that was removed. */
  const effectiveSelection = useMemo(() => {
    if (!selection) {
      return null;
    }
    const exists = editorState.grids.some(
      (grid) => grid.id === selection.gridId,
    );
    return exists ? selection : null;
  }, [editorState.grids, selection]);

  const spanActions = useMemo(
    () => spanActionEnablement(editorState.grids, effectiveSelection),
    [editorState.grids, effectiveSelection],
  );

  const updateGrid = useCallback(
    (gridId: string, updater: (grid: Grid) => Grid) => {
      setEditorState((prev) => {
        const index = prev.grids.findIndex((grid) => grid.id === gridId);
        if (index === -1) {
          return prev;
        }
        const current = prev.grids[index];
        const next = updater(current);
        return replaceGridInState(prev, gridId, next);
      });
    },
    [],
  );

  const applyToggleResult = useCallback(
    (gridId: string, result: ToggleSegmentResult) => {
      if (!result.ok) {
        return;
      }
      setEditorState((prev) => replaceGridInState(prev, gridId, result.value));
    },
    [],
  );

  const newGridId = useCallback(() => crypto.randomUUID(), []);

  const insertGrid = useCallback((grid: Grid) => {
    setEditorState((prev) => ({ ...prev, grids: [...prev.grids, grid] }));
    setSelection({ gridId: grid.id, rowSpan: 0, columnSpan: 0 });
  }, []);

  const applyCreateGridResult = useCallback(
    (result: CreateGridResult) => {
      if (!result.ok) {
        return false;
      }
      insertGrid(result.value);
      return true;
    },
    [insertGrid],
  );

  const applyCreateUniformGridResult = useCallback(
    (result: CreateUniformGridResult) => {
      if (!result.ok) {
        return false;
      }
      insertGrid(result.value);
      return true;
    },
    [insertGrid],
  );

  const tryCreateGrid = useCallback(
    (input: CreateGridInput, view: ViewSize) =>
      applyCreateGridResult(createGrid(input, view)),
    [applyCreateGridResult],
  );

  const tryCreateUniformGrid = useCallback(
    (input: CreateUniformGridInput, view: ViewSize) =>
      applyCreateUniformGridResult(createUniformGrid(input, view)),
    [applyCreateUniformGridResult],
  );

  const onMoveGrid = useCallback(
    (
      gridId: string,
      startGrid: Grid,
      dx: number,
      dy: number,
      view: ViewSize,
    ) => {
      updateGrid(gridId, () => moveGrid(startGrid, dx, dy, view));
    },
    [updateGrid],
  );

  const onDragBoundary = useCallback(
    (
      gridId: string,
      startGrid: Grid,
      axis: DragBoundaryAxis,
      boundaryIndex: number,
      newCoordinate: number,
      view: ViewSize,
    ) => {
      updateGrid(gridId, () =>
        dragBoundary(startGrid, axis, boundaryIndex, newCoordinate, view),
      );
    },
    [updateGrid],
  );

  const onToggleSegment = useCallback(
    (gridId: string, ref: SegmentRef) => {
      const grid = editorState.grids.find((entry) => entry.id === gridId);
      if (!grid) {
        return;
      }
      applyToggleResult(gridId, toggleSegment(grid, ref));
    },
    [applyToggleResult, editorState.grids],
  );

  const runSpanOp = useCallback(
    (axis: "row" | "column", op: "split" | "remove") => {
      if (!effectiveSelection) {
        return;
      }
      const grid = editorState.grids.find(
        (entry) => entry.id === effectiveSelection.gridId,
      );
      if (!grid) {
        return;
      }

      const spanIndex =
        axis === "row"
          ? effectiveSelection.rowSpan
          : effectiveSelection.columnSpan;

      let result;
      if (op === "split") {
        result =
          axis === "row"
            ? splitRowSpan(grid, spanIndex)
            : splitColumnSpan(grid, spanIndex);
      } else {
        result =
          axis === "row"
            ? removeRowSpan(grid, spanIndex)
            : removeColumnSpan(grid, spanIndex);
      }

      if (!result.ok) {
        return;
      }
      setEditorState((prev) =>
        replaceGridInState(prev, effectiveSelection.gridId, result.value),
      );
    },
    [editorState.grids, effectiveSelection],
  );

  const onSplitRow = useCallback(() => runSpanOp("row", "split"), [runSpanOp]);
  const onSplitColumn = useCallback(
    () => runSpanOp("column", "split"),
    [runSpanOp],
  );
  const onRemoveRow = useCallback(
    () => runSpanOp("row", "remove"),
    [runSpanOp],
  );
  const onRemoveColumn = useCallback(
    () => runSpanOp("column", "remove"),
    [runSpanOp],
  );

  const onDeleteGrid = useCallback(() => {
    if (!effectiveSelection) {
      return;
    }
    const gridId = effectiveSelection.gridId;
    setEditorState((prev) => {
      const result = deleteGrid(prev, gridId);
      if (!result.ok) {
        return prev;
      }
      return result.value;
    });
    setSelection(null);
  }, [effectiveSelection]);

  const onInitialRowsChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = parseUniformCount(event.target.value);
      if (next != null) {
        setInitialRows(next);
      }
    },
    [],
  );

  const onInitialColumnsChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = parseUniformCount(event.target.value);
      if (next != null) {
        setInitialColumns(next);
      }
    },
    [],
  );

  return {
    editorState,
    setEditorState,
    tool,
    setTool,
    suggestFromText,
    setSuggestFromText,
    initialRows,
    setInitialRows,
    initialColumns,
    setInitialColumns,
    selection: effectiveSelection,
    setSelection,
    newGridId,
    insertGrid,
    tryCreateGrid,
    tryCreateUniformGrid,
    applyCreateGridResult,
    applyCreateUniformGridResult,
    onMoveGrid,
    onDragBoundary,
    onToggleSegment,
    onSplitRow,
    onSplitColumn,
    onRemoveRow,
    onRemoveColumn,
    onDeleteGrid,
    deleteGridEnabled: effectiveSelection !== null,
    splitRowEnabled: spanActions.splitRowEnabled,
    splitColumnEnabled: spanActions.splitColumnEnabled,
    removeRowEnabled: spanActions.removeRowEnabled,
    removeColumnEnabled: spanActions.removeColumnEnabled,
    onInitialRowsChange,
    onInitialColumnsChange,
  };
}

export type EditorSession = ReturnType<typeof useEditorSession>;
