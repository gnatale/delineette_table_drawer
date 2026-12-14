import type { QuarterTurn } from "@delineette/pdf/rotation";
import {
  DEFAULT_GRID_STYLE,
  type EditorState,
  type Grid,
} from "../../core/types.ts";

/** Empty editor snapshot before a document is open. */
export function emptyEditorState(): EditorState {
  return {
    grids: [],
    pageRotationOffsets: [],
    style: DEFAULT_GRID_STYLE,
  };
}

/** Fresh grids and zero rotation offsets for every page in the open PDF. */
export function editorStateForPageCount(pageCount: number): EditorState {
  const pageRotationOffsets: QuarterTurn[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageRotationOffsets.push(0);
  }
  return {
    grids: [],
    pageRotationOffsets,
    style: DEFAULT_GRID_STYLE,
  };
}

/** Swaps one grid in `grids` when `nextGrid` differs; unknown id is a no-op. */
export function replaceGridInState(
  state: EditorState,
  gridId: string,
  nextGrid: Grid,
): EditorState {
  const index = state.grids.findIndex((grid) => grid.id === gridId);
  if (index === -1) {
    return state;
  }
  const current = state.grids[index];
  if (current === nextGrid) {
    return state;
  }
  const grids = state.grids.slice();
  grids[index] = nextGrid;
  return { ...state, grids };
}

/** Appends grids in one snapshot; returns the same state when `grids` is empty. */
export function appendGrids(state: EditorState, grids: Grid[]): EditorState {
  if (grids.length === 0) {
    return state;
  }
  return {
    ...state,
    grids: [...state.grids, ...grids],
  };
}
