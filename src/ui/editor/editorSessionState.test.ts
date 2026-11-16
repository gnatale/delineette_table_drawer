import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "../../core/rowCategories.ts";
import type { Grid } from "../../core/types.ts";
import {
  appendGrids,
  editorStateForPageCount,
  emptyEditorState,
  replaceGridInState,
} from "./editorSessionState.ts";

describe("editorSessionState", () => {
  it("builds zero rotation offsets per page", () => {
    const state = editorStateForPageCount(3);
    expect(state.grids).toEqual([]);
    expect(state.pageRotationOffsets).toEqual([0, 0, 0]);
  });

  it("replaceGridInState swaps one grid immutably", () => {
    const gridA: Grid = {
      id: "a",
      pageIndex: 0,
      colBoundaries: [0, 10],
      rowBoundaries: [0, 10],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const gridB: Grid = {
      id: "b",
      pageIndex: 0,
      colBoundaries: [0, 20],
      rowBoundaries: [0, 20],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const prev = { ...emptyEditorState(), grids: [gridA, gridB] };
    const moved: Grid = {
      ...gridA,
      colBoundaries: [5, 15],
    };
    const next = replaceGridInState(prev, "a", moved);
    expect(next.grids[0]).toBe(moved);
    expect(next.grids[1]).toBe(gridB);
    expect(prev.grids[0]).toBe(gridA);
  });

  it("appendGrids is a no-op for an empty list", () => {
    const prev = emptyEditorState();
    expect(appendGrids(prev, [])).toBe(prev);
  });

  it("appendGrids adds several grids in one snapshot", () => {
    const gridA: Grid = {
      id: "a",
      pageIndex: 0,
      colBoundaries: [0, 10],
      rowBoundaries: [0, 10],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const gridB: Grid = {
      id: "b",
      pageIndex: 1,
      colBoundaries: [0, 10],
      rowBoundaries: [0, 10],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const prev = { ...emptyEditorState(), grids: [gridA] };
    const next = appendGrids(prev, [gridB]);
    expect(next.grids).toEqual([gridA, gridB]);
    expect(prev.grids).toEqual([gridA]);
  });

  it("replaceGridInState is a no-op for unknown ids and unchanged grids", () => {
    const gridA: Grid = {
      id: "a",
      pageIndex: 0,
      colBoundaries: [0, 10],
      rowBoundaries: [0, 10],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const prev = { ...emptyEditorState(), grids: [gridA] };
    expect(replaceGridInState(prev, "missing", gridA)).toBe(prev);
    expect(replaceGridInState(prev, "a", gridA)).toBe(prev);
  });
});
