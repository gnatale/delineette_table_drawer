import { describe, expect, it } from "vitest";

import {
  cssPixelsToViewPoints,
  HIT_TOLERANCE_CSS_PX,
} from "../../pdf/pointer.ts";
import { defaultRowCategories } from "../../core/rowCategories.ts";
import type { Grid } from "../../core/types.ts";
import { hitTestSelect } from "./hitTest.ts";

const twoByTwo: Grid = {
  id: "g1",
  pageIndex: 0,
  colBoundaries: [0, 50, 100],
  rowBoundaries: [0, 40, 80],
  rowCategories: defaultRowCategories(2),
  removedSegments: [],
};

function grid(id: string, overrides: Partial<Grid> = {}): Grid {
  const base = { ...twoByTwo, id, ...overrides };
  const rowBoundaries = base.rowBoundaries;
  return {
    ...base,
    rowCategories:
      overrides.rowCategories ?? defaultRowCategories(rowBoundaries.length - 1),
  };
}

describe("hitTestSelect", () => {
  it("returns interior span indices for a point inside a cell", () => {
    const hit = hitTestSelect({ x: 25, y: 20 }, [twoByTwo], 0, 0);
    expect(hit).toEqual({
      kind: "interior",
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
  });

  it("returns the lower-right cell span", () => {
    const hit = hitTestSelect({ x: 75, y: 60 }, [twoByTwo], 0, 0);
    expect(hit).toEqual({
      kind: "interior",
      gridId: "g1",
      rowSpan: 1,
      columnSpan: 1,
    });
  });

  it("prefers a boundary hit over interior when within tolerance", () => {
    const hit = hitTestSelect({ x: 50, y: 20 }, [twoByTwo], 0, 2);
    expect(hit).toEqual({
      kind: "boundary",
      gridId: "g1",
      axis: "column",
      boundaryIndex: 1,
    });
  });

  it("misses a boundary when farther than tolerance", () => {
    const hit = hitTestSelect({ x: 53, y: 20 }, [twoByTwo], 0, 2);
    expect(hit).toEqual({
      kind: "interior",
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 1,
    });
  });

  it("hits a row boundary on the perpendicular span", () => {
    const hit = hitTestSelect({ x: 25, y: 40 }, [twoByTwo], 0, 1);
    expect(hit).toEqual({
      kind: "boundary",
      gridId: "g1",
      axis: "row",
      boundaryIndex: 1,
    });
  });

  it("ignores grids on other pages", () => {
    const otherPage = grid("other", { pageIndex: 1 });
    const hit = hitTestSelect({ x: 25, y: 20 }, [otherPage, twoByTwo], 0, 0);
    expect(hit?.gridId).toBe("g1");
    expect(hitTestSelect({ x: 25, y: 20 }, [otherPage], 0, 0)).toBeNull();
  });

  it("lets a later overlapping grid win for interior", () => {
    const back = grid("back", {
      colBoundaries: [0, 120, 200],
      rowBoundaries: [0, 100, 160],
    });
    const front = grid("front", {
      colBoundaries: [10, 60, 110],
      rowBoundaries: [10, 50, 90],
    });
    const hit = hitTestSelect({ x: 30, y: 30 }, [back, front], 0, 0);
    expect(hit).toEqual({
      kind: "interior",
      gridId: "front",
      rowSpan: 0,
      columnSpan: 0,
    });
  });

  it("lets a later grid win a boundary tie at the same distance", () => {
    const back = grid("back", {
      colBoundaries: [0, 50, 100],
      rowBoundaries: [0, 80, 160],
    });
    const front = grid("front", {
      colBoundaries: [0, 50, 100],
      rowBoundaries: [0, 40, 80],
    });
    const hit = hitTestSelect({ x: 50, y: 20 }, [back, front], 0, 0);
    expect(hit).toEqual({
      kind: "boundary",
      gridId: "front",
      axis: "column",
      boundaryIndex: 1,
    });
  });

  it("uses view-space tolerance converted from CSS pixels", () => {
    const tolerance = cssPixelsToViewPoints(HIT_TOLERANCE_CSS_PX, 2, 1);
    const hit = hitTestSelect({ x: 50.5, y: 20 }, [twoByTwo], 0, tolerance);
    expect(hit?.kind).toBe("boundary");
  });
});

const threeRowGrid: Grid = {
  id: "g3",
  pageIndex: 0,
  colBoundaries: [0, 100],
  rowBoundaries: [0, 40, 80, 120],
  rowCategories: defaultRowCategories(3),
  removedSegments: [],
};

describe("header handle hit test", () => {
  it("prefers the header handle over a row boundary on the same line", () => {
    const handleSize = 4;
    const selection = {
      gridId: "g3",
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
    };
    const hit = hitTestSelect(
      { x: 5, y: 40 },
      [threeRowGrid],
      0,
      2,
      selection,
      handleSize,
    );
    expect(hit).toEqual({ kind: "header-handle", gridId: "g3" });
  });
});

describe("move handle hit test", () => {
  it("prefers the move grip over a boundary at the grid corner", () => {
    const handleSize = 8;
    const selection = {
      gridId: "g1",
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
    };
    const hit = hitTestSelect(
      { x: 4, y: 4 },
      [twoByTwo],
      0,
      2,
      selection,
      handleSize,
      200,
      200,
    );
    expect(hit).toEqual({ kind: "move-handle", gridId: "g1" });
  });

  it("still returns interior for a point inside a cell away from the grip", () => {
    const handleSize = 8;
    const selection = {
      gridId: "g1",
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
    };
    const hit = hitTestSelect(
      { x: 25, y: 20 },
      [twoByTwo],
      0,
      2,
      selection,
      handleSize,
      200,
      200,
    );
    expect(hit).toEqual({
      kind: "interior",
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
  });
});
