import { describe, expect, it } from "vitest";

import { drawableSegments, enumerateSegments } from "./segments.ts";
import type { Grid } from "./types.ts";

import { defaultRowCategories } from "./rowCategories.ts";

const twoByTwo: Grid = {
  id: "g1",
  pageIndex: 0,
  colBoundaries: [0, 50, 100],
  rowBoundaries: [0, 40, 80],
  rowCategories: defaultRowCategories(2),
  removedSegments: [],
};

describe("enumerateSegments", () => {
  it("lists every vertical and horizontal piece for a 2×2 grid", () => {
    const segments = enumerateSegments(twoByTwo);
    expect(segments).toHaveLength(12);

    expect(segments).toContainEqual({
      ref: { axis: "vertical", columnIndex: 0, rowIndex: 0 },
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 40,
    });
    expect(segments).toContainEqual({
      ref: { axis: "vertical", columnIndex: 2, rowIndex: 1 },
      x1: 100,
      y1: 40,
      x2: 100,
      y2: 80,
    });
    expect(segments).toContainEqual({
      ref: { axis: "horizontal", rowIndex: 0, columnIndex: 0 },
      x1: 0,
      y1: 0,
      x2: 50,
      y2: 0,
    });
    expect(segments).toContainEqual({
      ref: { axis: "horizontal", rowIndex: 2, columnIndex: 1 },
      x1: 50,
      y1: 80,
      x2: 100,
      y2: 80,
    });
  });

  it("includes outer border segments", () => {
    const segments = enumerateSegments(twoByTwo);
    const outerVertical = segments.filter(
      (s) => s.ref.axis === "vertical" && s.ref.columnIndex === 0,
    );
    expect(outerVertical).toHaveLength(2);
    expect(outerVertical.every((s) => s.x1 === 0)).toBe(true);

    const topEdge = segments.filter(
      (s) => s.ref.axis === "horizontal" && s.ref.rowIndex === 0 && s.y1 === 0,
    );
    expect(topEdge).toHaveLength(2);
  });
});

describe("drawableSegments", () => {
  it("omits segments listed in removedSegments", () => {
    const removed = {
      axis: "horizontal" as const,
      rowIndex: 1,
      columnIndex: 0,
    };
    const grid: Grid = {
      ...twoByTwo,
      removedSegments: [removed],
    };
    const all = enumerateSegments(grid);
    const drawable = drawableSegments(grid);
    expect(drawable).toHaveLength(all.length - 1);
    expect(
      drawable.some(
        (s) =>
          s.ref.axis === removed.axis &&
          s.ref.rowIndex === removed.rowIndex &&
          s.ref.columnIndex === removed.columnIndex,
      ),
    ).toBe(false);
  });
});
