import { describe, expect, it } from "vitest";

import { dragBoundary, moveGrid } from "./geometry.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import { removeSegment } from "./toggleSegment.ts";
import { gridIsValid } from "./validations.ts";
import type { Grid, SegmentRef, ViewSize } from "./types.ts";

const view: ViewSize = { viewWidth: 100, viewHeight: 80 };

function baseGrid(): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    rowCategories: defaultRowCategories(2),
    removedSegments: [],
  };
}

describe("moveGrid", () => {
  it("clamps translation so the grid stays on the page", () => {
    const grid: Grid = {
      ...baseGrid(),
      colBoundaries: [10, 60],
      rowBoundaries: [5, 45],
      rowCategories: defaultRowCategories(1),
    };
    const moved = moveGrid(grid, 50, 40, view);
    expect(moved.colBoundaries).toEqual([50, 100]);
    expect(moved.rowBoundaries).toEqual([40, 80]);
    expect(gridIsValid(moved, view)).toBe(true);
  });

  it("Does not move the grid when it cannot fit on the page", () => {
    const grid: Grid = {
      ...baseGrid(),
      colBoundaries: [-5, 105],
      rowBoundaries: [0, 40],
      rowCategories: defaultRowCategories(1),
    };
    const moved = moveGrid(grid, 10, 0, view);
    expect(moved.colBoundaries).toEqual([-5, 105]);
    expect(moved.rowBoundaries).toEqual([0, 40]);
  });

  it("copies removed segments without restoring them", () => {
    const ref: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 1,
    };
    const removed = removeSegment(baseGrid(), ref);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;

    const moved = moveGrid(removed.value, 5, 0, view);
    expect(moved.removedSegments).toEqual([ref]);
  });
});

describe("dragBoundary", () => {
  it("clamps an internal boundary so it cannot cross neighbors", () => {
    const grid = baseGrid();
    const dragged = dragBoundary(grid, "column", 1, 100, view);
    expect(dragged.colBoundaries).toEqual([0, 96, 100]);

    const inward = dragBoundary(grid, "column", 1, 0, view);
    expect(inward.colBoundaries).toEqual([0, 4, 100]);

    expect(dragBoundary(grid, "row", 1, 200, view).rowBoundaries[1]).toBe(76);
  });

  it("clamps edge boundaries to the page", () => {
    const grid = baseGrid();
    expect(dragBoundary(grid, "column", 0, -20, view).colBoundaries[0]).toBe(0);
    expect(dragBoundary(grid, "column", 2, 200, view).colBoundaries[2]).toBe(
      100,
    );
    expect(dragBoundary(grid, "row", 0, -20, view).rowBoundaries[0]).toBe(0);
    expect(dragBoundary(grid, "row", 2, 200, view).rowBoundaries[2]).toBe(80);
  });

  it("does not restore a removed segment on the dragged boundary", () => {
    const ref: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 1,
    };
    const removed = removeSegment(baseGrid(), ref);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;

    const dragged = dragBoundary(removed.value, "column", 1, 60, view);
    expect(dragged.removedSegments).toEqual([ref]);
    expect(dragged.colBoundaries[1]).toBe(60);
  });

  it("throws when boundaryIndex is out of range", () => {
    const grid = baseGrid();
    expect(() => dragBoundary(grid, "column", -1, 50, view)).toThrow(
      RangeError,
    );
    expect(() => dragBoundary(grid, "column", 3, 50, view)).toThrow(
      /out of range for column boundaries/,
    );
    expect(() => dragBoundary(grid, "row", 3, 40, view)).toThrow(
      /out of range for row boundaries/,
    );
  });

  it("does not move a boundary already at the minimum gap from both neighbors", () => {
    const grid: Grid = {
      ...baseGrid(),
      colBoundaries: [0, 4, 8],
      rowBoundaries: [0, 40, 80],
    };
    const dragged = dragBoundary(grid, "column", 1, 50, view);
    expect(dragged.colBoundaries).toEqual([0, 4, 8]);
  });
});
