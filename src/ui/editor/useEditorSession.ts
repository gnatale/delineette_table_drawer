import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  commit,
  createGrid,
  createUniformGrid,
  deleteGrid,
  dragBoundary,
  finishGesture,
  subdivideDraggedOuterSpan,
  gridWithHeaderPrefix,
  moveGrid,
  removeColumnSpan,
  removeRowSpan,
  replacePresent,
  rotatePages,
  setStyle,
  mergeCells,
  splitColumnSpan,
  splitRowSpan,
  unmergeCells,
  undo,
  type CreateGridInput,
  type RotatePageInput,
  type RotatePagesAction,
  type CreateGridResult,
  type CreateUniformGridInput,
  type CreateUniformGridResult,
  type DragBoundaryAxis,
  type EditorState,
  type Grid,
  type GridStyle,
  type History,
  type TextRun,
  type ViewSize,
} from "../../core/index.ts";
import {
  appendGrids,
  emptyEditorState,
  replaceGridInState,
} from "./editorSessionState.ts";
import type { EditorTool, GridSelection } from "./editorSessionTypes.ts";
import { effectiveGridSelection } from "./effectiveGridSelection.ts";

export type { EditorTool, GridSelection } from "./editorSessionTypes.ts";

const DEFAULT_INITIAL_ROWS = 3;
const DEFAULT_INITIAL_COLUMNS = 3;

function emptyHistory(present: EditorState = emptyEditorState()): History {
  return { past: [], present };
}

function parseUniformCount(raw: string): number | null {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return null;
  }
  return parsed;
}

export function useEditorSession(
  sessionId: number | null,
  initialState: EditorState,
) {
  const [history, setHistory] = useState<History>(() =>
    emptyHistory(initialState),
  );
  const gestureBaselineRef = useRef<EditorState | null>(null);
  const outerSuggestGenerationRef = useRef(0);
  const [tool, setTool] = useState<EditorTool>("create");
  const [suggestFromText, setSuggestFromText] = useState(true);
  const [initialRows, setInitialRows] = useState(DEFAULT_INITIAL_ROWS);
  const [initialColumns, setInitialColumns] = useState(DEFAULT_INITIAL_COLUMNS);
  const [selection, setSelection] = useState<GridSelection | null>(null);
  const [boundSessionId, setBoundSessionId] = useState<number | null>(
    sessionId,
  );

  const editorState = history.present;

  if (sessionId !== boundSessionId) {
    setBoundSessionId(sessionId);
    setHistory(
      emptyHistory(sessionId === null ? emptyEditorState() : initialState),
    );
    setSelection(null);
  }

  useEffect(() => {
    gestureBaselineRef.current = null;
  }, [boundSessionId]);

  /* `selection` is session UI state (not on the undo stack). Grids can change
   * without a new click — undo, delete, split/remove span — so stored ids or
   * span indices may be stale; `effectiveSelection` is the clamped view for ops
   * and overlay chrome. */
  const effectiveSelection = useMemo(
    () => effectiveGridSelection(editorState.grids, selection),
    [editorState.grids, selection],
  );

  /** Start of a drag that should be one undo step; see `finishGesture` in `core/history.ts`. */
  const beginGesture = useCallback(() => {
    if (gestureBaselineRef.current !== null) {
      const stuckBaseline = gestureBaselineRef.current;
      gestureBaselineRef.current = null;
      outerSuggestGenerationRef.current += 1;
      setHistory((prev) => finishGesture(prev, stuckBaseline));
    }
    gestureBaselineRef.current = history.present;
  }, [history.present]);

  const endGesture = useCallback(() => {
    const baseline = gestureBaselineRef.current;
    if (baseline === null) {
      return;
    }
    gestureBaselineRef.current = null;
    outerSuggestGenerationRef.current += 1;
    setHistory((prev) => finishGesture(prev, baseline));
  }, []);

  const captureOuterBoundarySuggestGeneration = useCallback(
    () => outerSuggestGenerationRef.current,
    [],
  );

  /** Commits `releasedGrid` (the pointer-up drag) plus any text subdivision as one undo step.
   * Ignores the call when a newer gesture already finished this drag. */
  const completeOuterBoundaryDragWithSuggestion = useCallback(
    (
      generation: number,
      releasedGrid: Grid,
      axis: DragBoundaryAxis,
      boundaryIndex: number,
      runs: TextRun[],
    ) => {
      if (generation !== outerSuggestGenerationRef.current) {
        return;
      }
      const baseline = gestureBaselineRef.current;
      if (baseline === null) {
        return;
      }
      gestureBaselineRef.current = null;
      outerSuggestGenerationRef.current += 1;
      setHistory((prev) => {
        if (!prev.present.grids.some((grid) => grid.id === releasedGrid.id)) {
          return finishGesture(prev, baseline);
        }
        const nextGrid = subdivideDraggedOuterSpan(
          releasedGrid,
          axis,
          boundaryIndex,
          runs,
        );
        const nextPresent = replaceGridInState(
          prev.present,
          releasedGrid.id,
          nextGrid,
        );
        return finishGesture(
          { past: prev.past, present: nextPresent },
          baseline,
        );
      });
    },
    [],
  );

  /** Live drag feedback: swaps one grid in `present` via `replacePresent` so
   * pointer moves do not grow the undo stack; `endGesture` commits the whole drag. */
  const previewGridUpdate = useCallback(
    (gridId: string, updater: (grid: Grid) => Grid) => {
      setHistory((prev) => {
        const index = prev.present.grids.findIndex(
          (grid) => grid.id === gridId,
        );
        if (index === -1) {
          return prev;
        }
        const current = prev.present.grids[index];
        const nextGrid = updater(current);
        const next = replaceGridInState(prev.present, gridId, nextGrid);
        return replacePresent(prev, next);
      });
    },
    [],
  );

  const newGridId = useCallback(() => crypto.randomUUID(), []);

  const insertGrid = useCallback((grid: Grid) => {
    setHistory((prev) =>
      commit(prev, {
        ...prev.present,
        grids: [...prev.present.grids, grid],
      }),
    );
    setSelection({
      gridId: grid.id,
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
    });
  }, []);

  const insertGrids = useCallback((grids: Grid[]) => {
    setHistory((prev) => {
      const next = appendGrids(prev.present, grids);
      if (next === prev.present) {
        return prev;
      }
      return commit(prev, next);
    });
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
      previewGridUpdate(gridId, () => moveGrid(startGrid, dx, dy, view));
    },
    [previewGridUpdate],
  );

  /** Discrete move (keyboard nudge): one `commit` per call, not a drag gesture. */
  const onNudgeGrid = useCallback(
    (dx: number, dy: number, view: ViewSize) => {
      if (!effectiveSelection) {
        return;
      }
      const gridId = effectiveSelection.gridId;
      const grid = editorState.grids.find((entry) => entry.id === gridId);
      if (!grid) {
        return;
      }
      const nextGrid = moveGrid(grid, dx, dy, view);
      setHistory((prev) =>
        commit(prev, replaceGridInState(prev.present, gridId, nextGrid)),
      );
    },
    [editorState.grids, effectiveSelection],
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
      previewGridUpdate(gridId, () =>
        dragBoundary(startGrid, axis, boundaryIndex, newCoordinate, view),
      );
    },
    [previewGridUpdate],
  );

  const onSetHeaderPrefix = useCallback(
    (gridId: string, headerLength: number) => {
      previewGridUpdate(gridId, (grid) =>
        gridWithHeaderPrefix(grid, headerLength),
      );
    },
    [previewGridUpdate],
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

      const singleSpanOnAxis =
        axis === "row"
          ? effectiveSelection.rowStart === effectiveSelection.rowEnd
          : effectiveSelection.columnStart === effectiveSelection.columnEnd;
      if (!singleSpanOnAxis) {
        return;
      }

      const spanIndex =
        axis === "row"
          ? effectiveSelection.rowStart
          : effectiveSelection.columnStart;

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
      setHistory((prev) =>
        commit(
          prev,
          replaceGridInState(
            prev.present,
            effectiveSelection.gridId,
            result.value,
          ),
        ),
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

  const onMergeCells = useCallback(() => {
    if (!effectiveSelection) {
      return;
    }
    const grid = editorState.grids.find(
      (entry) => entry.id === effectiveSelection.gridId,
    );
    if (!grid) {
      return;
    }
    const result = mergeCells(grid, {
      rowStart: effectiveSelection.rowStart,
      rowEnd: effectiveSelection.rowEnd,
      columnStart: effectiveSelection.columnStart,
      columnEnd: effectiveSelection.columnEnd,
    });
    if (!result.ok) {
      return;
    }
    setHistory((prev) =>
      commit(
        prev,
        replaceGridInState(
          prev.present,
          effectiveSelection.gridId,
          result.value,
        ),
      ),
    );
    setSelection({ gridId: effectiveSelection.gridId, ...result.range });
  }, [editorState.grids, effectiveSelection]);

  const onUnmergeCells = useCallback(() => {
    if (!effectiveSelection) {
      return;
    }
    const grid = editorState.grids.find(
      (entry) => entry.id === effectiveSelection.gridId,
    );
    if (!grid) {
      return;
    }
    const result = unmergeCells(grid, {
      rowStart: effectiveSelection.rowStart,
      rowEnd: effectiveSelection.rowEnd,
      columnStart: effectiveSelection.columnStart,
      columnEnd: effectiveSelection.columnEnd,
    });
    if (!result.ok) {
      return;
    }
    setHistory((prev) =>
      commit(
        prev,
        replaceGridInState(
          prev.present,
          effectiveSelection.gridId,
          result.value,
        ),
      ),
    );
  }, [editorState.grids, effectiveSelection]);

  const onDeleteGrid = useCallback(() => {
    if (!effectiveSelection) {
      return;
    }
    const gridId = effectiveSelection.gridId;
    setHistory((prev) => {
      const result = deleteGrid(prev.present, gridId);
      if (!result.ok) {
        return prev;
      }
      return commit(prev, result.value);
    });
    setSelection(null);
  }, [effectiveSelection]);

  const onUndo = useCallback(() => {
    setHistory((prev) => undo(prev));
  }, []);

  /**
   * Applies a toolbar rotation (CW / CCW / reset) to the given pages and records
   * one undo step for the whole batch. Delegates to {@link rotatePages}: each
   * listed page gets a new `rotationOffset` only when its effective display
   * rotation would change; when it would change, every grid on that page is
   * removed (boundaries are not transformed—user redraws in the new view).
   * Pages omitted from `pages` and pages where the action is a no-op are
   * unchanged. {@link commit} skips history when nothing changed.
   */
  const onRotatePages = useCallback(
    (pages: RotatePageInput[], action: RotatePagesAction) => {
      if (pages.length === 0) {
        return;
      }
      setHistory((prev) =>
        commit(prev, rotatePages(prev.present, pages, action)),
      );
    },
    [],
  );

  const canUndo = history.past.length > 0;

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

  const onStyleChange = useCallback((style: GridStyle) => {
    setHistory((prev) => {
      const result = setStyle(prev.present, style);
      if (!result.ok) {
        return prev;
      }
      return commit(prev, result.value);
    });
  }, []);

  return {
    editorState,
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
    insertGrids,
    tryCreateGrid,
    tryCreateUniformGrid,
    applyCreateGridResult,
    applyCreateUniformGridResult,
    beginGesture,
    endGesture,
    captureOuterBoundarySuggestGeneration,
    completeOuterBoundaryDragWithSuggestion,
    onMoveGrid,
    onNudgeGrid,
    onDragBoundary,
    onSetHeaderPrefix,
    onSplitRow,
    onSplitColumn,
    onRemoveRow,
    onRemoveColumn,
    onMergeCells,
    onUnmergeCells,
    onDeleteGrid,
    onUndo,
    onRotatePages,
    canUndo,
    onStyleChange,
    onInitialRowsChange,
    onInitialColumnsChange,
  };
}

export type EditorSession = ReturnType<typeof useEditorSession>;
