import { describe, expect, it } from "vitest";

import {
  boundariesAreValid,
  gridIsValid,
  segmentRefInRange,
  validateBoundaries,
  validateGrid,
  validateSegmentRef,
} from "./validations.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import type { Grid } from "./types.ts";

function grid(overrides: Partial<Grid> = {}): Grid {
  const rowBoundaries = overrides.rowBoundaries ?? [0, 40, 80];
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 50, 100],
    rowBoundaries,
    rowCategories:
      overrides.rowCategories ?? defaultRowCategories(rowBoundaries.length - 1),
    removedSegments: [],
    ...overrides,
  };
}

describe("validateBoundaries", () => {
  it("accepts strictly increasing boundaries with minimum gap inside extent", () => {
    expect(validateBoundaries([0, 4, 100], 100)).toEqual({ ok: true });
  });

  it("rejects invalid extent before boundary checks", () => {
    expect(validateBoundaries([0, 4, 100], Number.NaN)).toEqual({
      ok: false,
      reason: "invalid_extent",
    });
    expect(validateBoundaries([0, 4, 100], -1)).toEqual({
      ok: false,
      reason: "invalid_extent",
    });
  });

  it("rejects fewer than two boundaries", () => {
    expect(validateBoundaries([0], 100)).toEqual({
      ok: false,
      reason: "too_few_boundaries",
    });
    expect(validateBoundaries([], 100)).toEqual({
      ok: false,
      reason: "too_few_boundaries",
    });
  });

  it("rejects a gap smaller than MIN_BOUNDARY_GAP_PT", () => {
    expect(validateBoundaries([0, 3], 10)).toEqual({
      ok: false,
      reason: "gap_too_small",
      index: 1,
    });
  });

  it("rejects values outside [0, extent]", () => {
    expect(validateBoundaries([-1, 10], 100)).toEqual({
      ok: false,
      reason: "boundary_out_of_range",
      index: 0,
    });
    expect(validateBoundaries([0, 101], 100)).toEqual({
      ok: false,
      reason: "boundary_out_of_range",
      index: 1,
    });
  });
});

describe("boundariesAreValid", () => {
  it("matches validateBoundaries ok", () => {
    expect(boundariesAreValid([0, 4, 100], 100)).toBe(true);
    expect(boundariesAreValid([0, 3], 10)).toBe(false);
  });
});

describe("validateSegmentRef", () => {
  const g = grid();

  it("accepts vertical refs on column lines and row-span starts", () => {
    expect(
      validateSegmentRef(g, {
        axis: "vertical",
        columnIndex: 0,
        rowIndex: 0,
      }),
    ).toEqual({ ok: true });
    expect(
      validateSegmentRef(g, {
        axis: "vertical",
        columnIndex: 2,
        rowIndex: 1,
      }),
    ).toEqual({ ok: true });
  });

  it("accepts horizontal refs on row lines and column-span starts", () => {
    expect(
      validateSegmentRef(g, {
        axis: "horizontal",
        rowIndex: 0,
        columnIndex: 0,
      }),
    ).toEqual({ ok: true });
    expect(
      validateSegmentRef(g, {
        axis: "horizontal",
        rowIndex: 2,
        columnIndex: 1,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects invalid vertical segments", () => {
    expect(
      validateSegmentRef(g, {
        axis: "vertical",
        columnIndex: 3,
        rowIndex: 0,
      }),
    ).toEqual({ ok: false, reason: "invalid_vertical_segment" });
    expect(
      validateSegmentRef(g, {
        axis: "vertical",
        columnIndex: 0,
        rowIndex: 2,
      }),
    ).toEqual({ ok: false, reason: "invalid_vertical_segment" });
  });

  it("rejects invalid horizontal segments", () => {
    expect(
      validateSegmentRef(g, {
        axis: "horizontal",
        rowIndex: 3,
        columnIndex: 0,
      }),
    ).toEqual({ ok: false, reason: "invalid_horizontal_segment" });
    expect(
      validateSegmentRef(g, {
        axis: "horizontal",
        rowIndex: 0,
        columnIndex: 2,
      }),
    ).toEqual({ ok: false, reason: "invalid_horizontal_segment" });
  });

  it("rejects invalid column count before segment checks", () => {
    expect(
      validateSegmentRef(
        grid({ colBoundaries: [0], rowBoundaries: [0, 40, 80] }),
        { axis: "vertical", columnIndex: 0, rowIndex: 0 },
      ),
    ).toEqual({ ok: false, reason: "invalid_column_count" });
  });

  it("rejects invalid row count before segment checks", () => {
    expect(
      validateSegmentRef(
        grid({ colBoundaries: [0, 50, 100], rowBoundaries: [0] }),
        { axis: "horizontal", rowIndex: 0, columnIndex: 0 },
      ),
    ).toEqual({ ok: false, reason: "invalid_row_count" });
  });
});

describe("segmentRefInRange", () => {
  it("matches validateSegmentRef ok", () => {
    const g = grid();
    expect(
      segmentRefInRange(g, {
        axis: "vertical",
        columnIndex: 0,
        rowIndex: 0,
      }),
    ).toBe(true);
    expect(
      segmentRefInRange(g, {
        axis: "vertical",
        columnIndex: 99,
        rowIndex: 0,
      }),
    ).toBe(false);
  });
});

describe("validateGrid rowCategories", () => {
  const view = { viewWidth: 100, viewHeight: 80 };

  it("rejects categories that do not match row count or prefix rules", () => {
    expect(validateGrid(grid({ rowCategories: [["header"]] }), view)).toEqual({
      ok: false,
      reason: "row_categories_invalid",
      details: { reason: "length_mismatch" },
    });
    expect(
      validateGrid(grid({ rowCategories: [["data"], ["header"]] }), view),
    ).toEqual({
      ok: false,
      reason: "row_categories_invalid",
      details: { reason: "header_after_data", index: 1 },
    });
  });
});

describe("validateGrid", () => {
  const view = { viewWidth: 100, viewHeight: 80 };

  it("accepts a grid with valid boundaries and removals", () => {
    expect(validateGrid(grid(), view)).toEqual({ ok: true });
  });

  it("wraps column boundary failures", () => {
    expect(validateGrid(grid({ colBoundaries: [0, 3] }), view)).toEqual({
      ok: false,
      reason: "col_boundaries_invalid",
      details: { ok: false, reason: "gap_too_small", index: 1 },
    });
  });

  it("wraps row boundary failures including invalid extent", () => {
    expect(
      validateGrid(grid(), { viewWidth: 100, viewHeight: Number.NaN }),
    ).toEqual({
      ok: false,
      reason: "row_boundaries_invalid",
      details: { ok: false, reason: "invalid_extent" },
    });
  });

  it("rejects duplicate removed segment refs", () => {
    const ref = {
      axis: "vertical" as const,
      columnIndex: 1,
      rowIndex: 0,
    };
    expect(validateGrid(grid({ removedSegments: [ref, ref] }), view)).toEqual({
      ok: false,
      reason: "duplicate_removed_segment",
      ref,
    });
  });

  it("rejects removed refs that are out of range", () => {
    const ref = { axis: "vertical" as const, columnIndex: 99, rowIndex: 0 };
    expect(validateGrid(grid({ removedSegments: [ref] }), view)).toEqual({
      ok: false,
      reason: "removed_segment_invalid",
      ref,
      details: { reason: "invalid_vertical_segment" },
    });
  });
});

describe("gridIsValid", () => {
  const view = { viewWidth: 100, viewHeight: 80 };

  it("matches validateGrid ok", () => {
    expect(gridIsValid(grid(), view)).toBe(true);
    expect(
      gridIsValid(
        grid({
          removedSegments: [{ axis: "vertical", columnIndex: 99, rowIndex: 0 }],
        }),
        view,
      ),
    ).toBe(false);
  });
});
