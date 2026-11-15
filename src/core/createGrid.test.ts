import { describe, expect, it } from "vitest";

import { createGrid, createUniformGrid } from "./createGrid.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import type { ViewSize } from "./types.ts";

const view: ViewSize = { viewWidth: 100, viewHeight: 80 };

describe("createGrid", () => {
  it("accepts valid explicit boundaries", () => {
    const result = createGrid(
      {
        id: "g1",
        pageIndex: 0,
        colBoundaries: [0, 50, 100],
        rowBoundaries: [0, 40, 80],
      },
      view,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        id: "g1",
        pageIndex: 0,
        colBoundaries: [0, 50, 100],
        rowBoundaries: [0, 40, 80],
        rowCategories: defaultRowCategories(2),
        removedSegments: [],
      },
    });
  });

  it("rejects boundaries that fail validation", () => {
    const result = createGrid(
      {
        id: "g1",
        pageIndex: 0,
        colBoundaries: [0, 3],
        rowBoundaries: [0, 40],
      },
      view,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("grid_invalid");
      expect(result.details.reason).toBe("col_boundaries_invalid");
    }
  });
});

describe("createUniformGrid", () => {
  it("clamps a partial off-page drag before dividing spans", () => {
    const result = createUniformGrid(
      {
        id: "g1",
        pageIndex: 0,
        rect: { xMin: -20, xMax: 60, yMin: 10, yMax: 50 },
        rows: 2,
        columns: 2,
      },
      view,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        id: "g1",
        pageIndex: 0,
        colBoundaries: [0, 30, 60],
        rowBoundaries: [10, 30, 50],
        rowCategories: defaultRowCategories(2),
        removedSegments: [],
      },
    });
  });

  it("normalizes an inverted drag rectangle", () => {
    const result = createUniformGrid(
      {
        id: "g1",
        pageIndex: 0,
        rect: { xMin: 60, xMax: 0, yMin: 50, yMax: 10 },
        rows: 1,
        columns: 1,
      },
      view,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.colBoundaries).toEqual([0, 60]);
      expect(result.value.rowBoundaries).toEqual([10, 50]);
      expect(result.value.rowCategories).toEqual(defaultRowCategories(1));
    }
  });

  it("rejects a box smaller than one span per axis", () => {
    expect(
      createUniformGrid(
        {
          id: "g1",
          pageIndex: 0,
          rect: { xMin: 0, xMax: 3, yMin: 0, yMax: 40 },
          rows: 1,
          columns: 1,
        },
        view,
      ),
    ).toEqual({ ok: false, reason: "insufficient_width" });

    expect(
      createUniformGrid(
        {
          id: "g1",
          pageIndex: 0,
          rect: { xMin: 0, xMax: 40, yMin: 0, yMax: 3 },
          rows: 1,
          columns: 1,
        },
        view,
      ),
    ).toEqual({ ok: false, reason: "insufficient_height" });
  });

  it("builds a 3×2 grid with equal gaps", () => {
    const page: ViewSize = { viewWidth: 120, viewHeight: 80 };
    const result = createUniformGrid(
      {
        id: "g1",
        pageIndex: 0,
        rect: { xMin: 0, xMax: 120, yMin: 0, yMax: 80 },
        rows: 2,
        columns: 3,
      },
      page,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        id: "g1",
        pageIndex: 0,
        colBoundaries: [0, 40, 80, 120],
        rowBoundaries: [0, 40, 80],
        rowCategories: defaultRowCategories(2),
        removedSegments: [],
      },
    });
  });

  it("rejects non-positive row or column counts", () => {
    expect(
      createUniformGrid(
        {
          id: "g1",
          pageIndex: 0,
          rect: { xMin: 0, xMax: 40, yMin: 0, yMax: 40 },
          rows: 0,
          columns: 1,
        },
        view,
      ),
    ).toEqual({ ok: false, reason: "invalid_row_or_column_count" });
  });
});
