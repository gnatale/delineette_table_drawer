import { describe, expect, it } from "vitest";

import { deleteGrid } from "./deleteGrid.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import { DEFAULT_GRID_STYLE, type EditorState, type Grid } from "./types.ts";

function grid(id: string): Grid {
  return {
    id,
    pageIndex: 0,
    colBoundaries: [0, 50],
    rowBoundaries: [0, 40],
    rowCategories: defaultRowCategories(1),
    removedSegments: [],
  };
}

function state(grids: Grid[]): EditorState {
  return {
    grids,
    pageRotationOffsets: [0, 90],
    style: DEFAULT_GRID_STYLE,
  };
}

describe("deleteGrid", () => {
  it("removes only the matching grid", () => {
    const before = state([grid("a"), grid("b")]);
    const result = deleteGrid(before, "a");
    expect(result).toEqual({
      ok: true,
      value: {
        grids: [grid("b")],
        pageRotationOffsets: [0, 90],
        style: DEFAULT_GRID_STYLE,
      },
    });
  });

  it("fails for an unknown id", () => {
    const before = state([grid("a")]);
    expect(deleteGrid(before, "missing")).toEqual({
      ok: false,
      reason: "unknown_grid",
    });
    expect(deleteGrid(before, "missing")).not.toBe(before);
  });
});
