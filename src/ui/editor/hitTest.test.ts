import { describe, expect, it } from "vitest";

import {
  cssPixelsToViewPoints,
  HIT_TOLERANCE_CSS_PX,
} from "../../pdf/pointer.ts";
import type { Grid } from "../../core/types.ts";
import { hitTestSegment, hitTestSelect } from "./hitTest.ts";

const twoByTwo: Grid = {
  id: "g1",
  pageIndex: 0,
  colBoundaries: [0, 50, 100],
  rowBoundaries: [0, 40, 80],
  removedSegments: [],
};

function grid(id: string, overrides: Partial<Grid> = {}): Grid {
  return { ...twoByTwo, id, ...overrides };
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

describe("hitTestSegment", () => {
  it("returns the closest segment within tolerance", () => {
    const hit = hitTestSegment({ x: 50, y: 20 }, [twoByTwo], 0, 2);
    expect(hit).toEqual({
      kind: "segment",
      gridId: "g1",
      ref: { axis: "vertical", rowIndex: 0, columnIndex: 1 },
    });
  });

  it("still hits segments listed in removedSegments", () => {
    const removed = {
      axis: "horizontal" as const,
      rowIndex: 1,
      columnIndex: 0,
    };
    const withRemoval = grid("g1", { removedSegments: [removed] });
    const hit = hitTestSegment({ x: 25, y: 40 }, [withRemoval], 0, 2);
    expect(hit?.ref).toEqual(removed);
  });

  it("prefers a closer segment over a farther one", () => {
    const hit = hitTestSegment({ x: 49, y: 20 }, [twoByTwo], 0, 2);
    expect(hit?.ref).toEqual({
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 1,
    });
  });

  it("lets a later grid win when segment distances tie", () => {
    const back = grid("back", {
      colBoundaries: [0, 50, 100],
      rowBoundaries: [0, 40, 80],
    });
    const front = grid("front", {
      colBoundaries: [0, 50, 100],
      rowBoundaries: [0, 40, 80],
    });
    const hit = hitTestSegment({ x: 50, y: 20 }, [back, front], 0, 2);
    expect(hit?.gridId).toBe("front");
  });
});
