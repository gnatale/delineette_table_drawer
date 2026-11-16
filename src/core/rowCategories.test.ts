import { describe, expect, it } from "vitest";

import {
  defaultRowCategories,
  gridWithHeaderPrefix,
  headerPrefixLength,
  ROW_CATEGORY_DATA,
  ROW_CATEGORY_HEADER,
  rowCategoriesForHeaderPrefix,
  validateRowCategories,
} from "./rowCategories.ts";
import type { Grid } from "./types.ts";

function sampleGrid(rowCategories: string[][]): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 100],
    rowBoundaries: [0, 40, 80, 120],
    rowCategories,
    removedSegments: [],
  };
}

describe("defaultRowCategories", () => {
  it("marks the first row header and the rest data", () => {
    expect(defaultRowCategories(0)).toEqual([]);
    expect(defaultRowCategories(1)).toEqual([[ROW_CATEGORY_HEADER]]);
    expect(defaultRowCategories(3)).toEqual([
      [ROW_CATEGORY_HEADER],
      [ROW_CATEGORY_DATA],
      [ROW_CATEGORY_DATA],
    ]);
  });
});

describe("validateRowCategories", () => {
  it("accepts a header prefix and all-data grids", () => {
    expect(validateRowCategories([["data"], ["data"]], 2)).toEqual({
      ok: true,
    });
    expect(
      validateRowCategories([[ROW_CATEGORY_HEADER], [ROW_CATEGORY_DATA]], 2),
    ).toEqual({ ok: true });
  });

  it("rejects length mismatch, invalid labels, and header after data", () => {
    expect(validateRowCategories([["header"]], 2)).toEqual({
      ok: false,
      reason: "length_mismatch",
    });
    expect(validateRowCategories([["title"]], 1)).toEqual({
      ok: false,
      reason: "invalid_label",
      index: 0,
    });
    expect(
      validateRowCategories([[ROW_CATEGORY_DATA], [ROW_CATEGORY_HEADER]], 2),
    ).toEqual({
      ok: false,
      reason: "header_after_data",
      index: 1,
    });
  });
});

describe("headerPrefixLength", () => {
  it("counts consecutive header rows", () => {
    expect(headerPrefixLength(defaultRowCategories(3))).toBe(1);
    expect(
      headerPrefixLength([
        [ROW_CATEGORY_HEADER],
        [ROW_CATEGORY_HEADER],
        [ROW_CATEGORY_DATA],
      ]),
    ).toBe(2);
    expect(headerPrefixLength([[ROW_CATEGORY_DATA]])).toBe(0);
  });
});

describe("rowCategoriesForHeaderPrefix", () => {
  it("assigns header to the first H rows", () => {
    expect(rowCategoriesForHeaderPrefix(0, 0)).toEqual([]);
    expect(rowCategoriesForHeaderPrefix(2, 0)).toEqual([
      [ROW_CATEGORY_DATA],
      [ROW_CATEGORY_DATA],
    ]);
    expect(rowCategoriesForHeaderPrefix(3, 2)).toEqual([
      [ROW_CATEGORY_HEADER],
      [ROW_CATEGORY_HEADER],
      [ROW_CATEGORY_DATA],
    ]);
  });
});

describe("gridWithHeaderPrefix", () => {
  it("updates categories for a new prefix", () => {
    const grid = sampleGrid(defaultRowCategories(3));
    const next = gridWithHeaderPrefix(grid, 2);
    expect(next).not.toBe(grid);
    expect(next.rowCategories).toEqual(rowCategoriesForHeaderPrefix(3, 2));
    expect(headerPrefixLength(next.rowCategories)).toBe(2);
  });

  it("clears the header at H = 0 and marks all rows at H = row count", () => {
    const grid = sampleGrid(defaultRowCategories(3));
    const noHeader = gridWithHeaderPrefix(grid, 0);
    expect(headerPrefixLength(noHeader.rowCategories)).toBe(0);
    const allHeader = gridWithHeaderPrefix(grid, 3);
    expect(
      allHeader.rowCategories.every((row) => row[0] === ROW_CATEGORY_HEADER),
    ).toBe(true);
  });

  it("returns the same grid when the prefix length is unchanged", () => {
    const grid = sampleGrid(defaultRowCategories(3));
    expect(gridWithHeaderPrefix(grid, 1)).toBe(grid);
  });

  it("throws when header length is out of range", () => {
    const grid = sampleGrid(defaultRowCategories(3));
    expect(() => gridWithHeaderPrefix(grid, -1)).toThrow(RangeError);
    expect(() => gridWithHeaderPrefix(grid, 4)).toThrow(RangeError);
  });
});
