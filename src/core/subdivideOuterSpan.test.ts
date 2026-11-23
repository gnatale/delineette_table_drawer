import { describe, expect, it } from "vitest";

import {
  defaultRowCategories,
  headerPrefixLength,
  ROW_CATEGORY_DATA,
  ROW_CATEGORY_HEADER,
  rowCategoriesForHeaderPrefix,
} from "./rowCategories.ts";
import { subdivideDraggedOuterSpan } from "./subdivideOuterSpan.ts";
import { removeSegment } from "./toggleSegment.ts";
import { gridIsValid } from "./validations.ts";
import type { Grid, TextRun, ViewSize } from "./types.ts";

const view: ViewSize = { viewWidth: 400, viewHeight: 400 };

function box(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  text = "x",
): TextRun {
  return { xMin, xMax, yMin, yMax, text };
}

function singleRowGrid(lo: number, hi: number): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 200],
    rowBoundaries: [lo, hi],
    rowCategories: defaultRowCategories(1),
    removedSegments: [],
  };
}

describe("subdivideDraggedOuterSpan", () => {
  it("throws when boundaryIndex is not an outer edge", () => {
    const grid = {
      ...singleRowGrid(0, 100),
      rowBoundaries: [0, 50, 100],
      rowCategories: defaultRowCategories(2),
    };
    expect(() =>
      subdivideDraggedOuterSpan(grid, "row", 1, [box(0, 40, 10, 20)]),
    ).toThrow(RangeError);
  });

  it("returns the same grid when no text overlaps the span", () => {
    const grid = singleRowGrid(0, 100);
    const items = [box(300, 320, 10, 20)];
    expect(subdivideDraggedOuterSpan(grid, "row", 1, items)).toBe(grid);
  });

  it("returns the same grid when suggestion yields no internal boundaries", () => {
    const grid = singleRowGrid(0, 100);
    const items = [box(0, 40, 30, 50)];
    expect(subdivideDraggedOuterSpan(grid, "row", 1, items)).toBe(grid);
  });

  it("inserts row internals for the last span (bottom outer)", () => {
    const grid = singleRowGrid(0, 100);
    const items = [box(0, 40, 10, 20), box(0, 40, 50, 60)];
    const next = subdivideDraggedOuterSpan(grid, "row", 1, items);
    expect(next).not.toBe(grid);
    expect(next.colBoundaries).toBe(grid.colBoundaries);
    expect(next.rowBoundaries).toHaveLength(3);
    expect(next.rowBoundaries[0]).toBe(0);
    expect(next.rowBoundaries[2]).toBe(100);
    expect(next.rowBoundaries[1]).toBeGreaterThan(10);
    expect(next.rowBoundaries[1]).toBeLessThan(60);
    expect(gridIsValid(next, view)).toBe(true);
  });

  it("inserts row internals for the first span (top outer)", () => {
    const grid = {
      ...singleRowGrid(50, 150),
      colBoundaries: [0, 200],
    };
    const items = [box(0, 40, 60, 70), box(0, 40, 120, 130)];
    const next = subdivideDraggedOuterSpan(grid, "row", 0, items);
    expect(next.rowBoundaries).toHaveLength(3);
    expect(next.rowBoundaries[0]).toBe(50);
    expect(next.rowBoundaries[2]).toBe(150);
    expect(gridIsValid(next, view)).toBe(true);
  });

  it("inserts column internals for the right outer edge", () => {
    const grid: Grid = {
      id: "g1",
      pageIndex: 0,
      colBoundaries: [0, 200],
      rowBoundaries: [0, 100],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const items = [box(10, 40, 10, 20), box(110, 180, 10, 20)];
    const next = subdivideDraggedOuterSpan(grid, "column", 1, items);
    expect(next.rowBoundaries).toBe(grid.rowBoundaries);
    expect(next.rowCategories).toBe(grid.rowCategories);
    expect(next.colBoundaries).toHaveLength(3);
    expect(next.colBoundaries[0]).toBe(0);
    expect(next.colBoundaries[2]).toBe(200);
    expect(gridIsValid(next, view)).toBe(true);
  });

  it("inserts column internals for the left outer edge", () => {
    const grid: Grid = {
      id: "g1",
      pageIndex: 0,
      colBoundaries: [20, 220],
      rowBoundaries: [0, 100],
      rowCategories: defaultRowCategories(1),
      removedSegments: [],
    };
    const items = [box(30, 70, 10, 20), box(130, 200, 10, 20)];
    const next = subdivideDraggedOuterSpan(grid, "column", 0, items);
    expect(next.colBoundaries).toHaveLength(3);
    expect(next.colBoundaries[0]).toBe(20);
    expect(next.colBoundaries[2]).toBe(220);
  });

  it("bumps rowIndex on removals after a row insert", () => {
    let grid: Grid = {
      id: "g1",
      pageIndex: 0,
      colBoundaries: [0, 200],
      rowBoundaries: [0, 40, 100],
      rowCategories: defaultRowCategories(2),
      removedSegments: [],
    };
    const removed = removeSegment(grid, {
      axis: "horizontal",
      rowIndex: 2,
      columnIndex: 0,
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    grid = removed.value;

    grid = {
      ...grid,
      rowBoundaries: [0, 40, 160],
    };

    const items = [box(0, 40, 90, 100), box(0, 40, 130, 140)];
    const next = subdivideDraggedOuterSpan(grid, "row", 2, items);
    expect(next.rowBoundaries.length).toBeGreaterThan(3);
    const insertCount = next.rowBoundaries.length - grid.rowBoundaries.length;
    expect(insertCount).toBeGreaterThan(0);
    expect(
      next.removedSegments.some(
        (ref) => ref.axis === "horizontal" && ref.rowIndex === 2 + insertCount,
      ),
    ).toBe(true);
    expect(
      next.removedSegments.some(
        (ref) => ref.axis === "horizontal" && ref.rowIndex === 2,
      ),
    ).toBe(false);
  });

  it("extends header prefix when subdividing a header row span", () => {
    const grid: Grid = {
      id: "g1",
      pageIndex: 0,
      colBoundaries: [0, 200],
      rowBoundaries: [0, 100],
      rowCategories: rowCategoriesForHeaderPrefix(1, 1),
      removedSegments: [],
    };
    const items = [box(0, 40, 20, 30), box(0, 40, 60, 70)];
    const next = subdivideDraggedOuterSpan(grid, "row", 1, items);
    expect(next.rowBoundaries.length).toBe(3);
    expect(headerPrefixLength(next.rowCategories)).toBe(2);
    expect(next.rowCategories[0]).toEqual([ROW_CATEGORY_HEADER]);
    expect(next.rowCategories[1]).toEqual([ROW_CATEGORY_HEADER]);
  });

  it("assigns data categories when subdividing a data row span", () => {
    const grid: Grid = {
      id: "g1",
      pageIndex: 0,
      colBoundaries: [0, 200],
      rowBoundaries: [0, 100, 200],
      rowCategories: rowCategoriesForHeaderPrefix(2, 1),
      removedSegments: [],
    };
    const items = [box(0, 40, 120, 130), box(0, 40, 170, 180)];
    const next = subdivideDraggedOuterSpan(grid, "row", 2, items);
    expect(next.rowBoundaries.length).toBeGreaterThan(2);
    const newRows = next.rowCategories.slice(1);
    expect(newRows.every((row) => row[0] === ROW_CATEGORY_DATA)).toBe(true);
  });
});
