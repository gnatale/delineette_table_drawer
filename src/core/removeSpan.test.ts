import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "./rowCategories.ts";
import { removeColumnSpan, removeRowSpan } from "./removeSpan.ts";
import { removeSegment } from "./toggleSegment.ts";
import { gridIsValid } from "./validations.ts";
import {
  DEFAULT_GRID_STYLE,
  type EditorState,
  type Grid,
  type SegmentRef,
  type ViewSize,
} from "./types.ts";

const view: ViewSize = { viewWidth: 100, viewHeight: 80 };

function threeColumnGrid(rowSpanCount = 2): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 10, 30, 50],
    rowBoundaries: [0, 40, 80],
    rowCategories: defaultRowCategories(rowSpanCount),
    removedSegments: [],
  };
}

describe("removeColumnSpan", () => {
  it("merges adjacent spans without moving other boundary coordinates", () => {
    expect(removeColumnSpan(threeColumnGrid(), 0)).toEqual({
      ok: true,
      value: {
        ...threeColumnGrid(),
        colBoundaries: [0, 30, 50],
      },
    });
    expect(removeColumnSpan(threeColumnGrid(), 1)).toEqual({
      ok: true,
      value: {
        ...threeColumnGrid(),
        colBoundaries: [0, 10, 50],
      },
    });
  });

  it("drops removals on the deleted line and removed span and decrements higher indices", () => {
    const onDeletedLine: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 2,
    };
    const onRemovedSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 0,
      columnIndex: 1,
    };
    const afterSpan: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 3,
    };
    let grid = threeColumnGrid();
    for (const ref of [onDeletedLine, onRemovedSpan, afterSpan]) {
      const removed = removeSegment(grid, ref);
      expect(removed.ok).toBe(true);
      if (!removed.ok) return;
      grid = removed.value;
    }

    const result = removeColumnSpan(grid, 1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.removedSegments).toEqual([
      { ...afterSpan, columnIndex: 2 },
    ]);
    expect(gridIsValid(result.value, view)).toBe(true);
  });

  it("keeps rowCategories when merging columns", () => {
    const g = threeColumnGrid();
    const result = removeColumnSpan(g, 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rowCategories).toBe(g.rowCategories);
  });

  it("rejects the last remaining column span and out-of-range indices", () => {
    const twoColumns: Grid = {
      ...threeColumnGrid(),
      colBoundaries: [0, 50],
    };
    expect(removeColumnSpan(twoColumns, 0)).toEqual({
      ok: false,
      reason: "only_one_span",
    });

    expect(removeColumnSpan(threeColumnGrid(), -1)).toEqual({
      ok: false,
      reason: "span_out_of_range",
    });
    expect(removeColumnSpan(threeColumnGrid(), 3)).toEqual({
      ok: false,
      reason: "span_out_of_range",
    });
  });

  it("does not mutate other grids in editor state", () => {
    const other: Grid = {
      id: "g2",
      pageIndex: 1,
      colBoundaries: [0, 100],
      rowBoundaries: [0, 80],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const state: EditorState = {
      grids: [threeColumnGrid(), other],
      pageRotationOffsets: [0, 0],
      style: DEFAULT_GRID_STYLE,
    };

    const result = removeColumnSpan(state.grids[0], 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(state.grids[1]).toBe(other);
    expect(state.grids[0].colBoundaries).toEqual([0, 10, 30, 50]);
  });
});

describe("removeRowSpan", () => {
  it("merges adjacent row spans without moving other boundary coordinates", () => {
    const grid: Grid = {
      ...threeColumnGrid(3),
      rowBoundaries: [0, 10, 30, 50],
    };
    expect(removeRowSpan(grid, 0)).toEqual({
      ok: true,
      value: {
        ...grid,
        rowBoundaries: [0, 30, 50],
        rowCategories: [["data"], ["data"]],
      },
    });
    expect(removeRowSpan(grid, 1)).toEqual({
      ok: true,
      value: {
        ...grid,
        rowBoundaries: [0, 10, 50],
        rowCategories: [["header"], ["data"]],
      },
    });
  });

  it("drops removals on the deleted line and removed span and decrements higher indices", () => {
    const grid: Grid = {
      ...threeColumnGrid(3),
      rowBoundaries: [0, 10, 30, 50],
    };
    const onDeletedLine: SegmentRef = {
      axis: "horizontal",
      rowIndex: 2,
      columnIndex: 0,
    };
    const onRemovedSpan: SegmentRef = {
      axis: "vertical",
      rowIndex: 1,
      columnIndex: 0,
    };
    const afterSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 3,
      columnIndex: 0,
    };
    let edited = grid;
    for (const ref of [onDeletedLine, onRemovedSpan, afterSpan]) {
      const removed = removeSegment(edited, ref);
      expect(removed.ok).toBe(true);
      if (!removed.ok) return;
      edited = removed.value;
    }

    const result = removeRowSpan(edited, 1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.removedSegments).toEqual([
      { ...afterSpan, rowIndex: 2 },
    ]);
    expect(gridIsValid(result.value, view)).toBe(true);
  });

  it("shrinks the header prefix without promoting data when removing a header row", () => {
    const grid: Grid = {
      ...threeColumnGrid(),
      rowCategories: [["header"], ["data"]],
    };
    const result = removeRowSpan(grid, 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rowCategories).toEqual([["data"]]);
  });

  it("leaves the header prefix unchanged when removing a data row", () => {
    const grid: Grid = {
      ...threeColumnGrid(3),
      rowBoundaries: [0, 10, 30, 50],
      rowCategories: [["header"], ["data"], ["data"]],
    };
    const result = removeRowSpan(grid, 2);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rowCategories).toEqual([["header"], ["data"]]);
  });

  it("rejects the last remaining row span", () => {
    expect(
      removeRowSpan(
        {
          ...threeColumnGrid(),
          rowBoundaries: [0, 80],
        },
        0,
      ),
    ).toEqual({
      ok: false,
      reason: "only_one_span",
    });
  });
});
