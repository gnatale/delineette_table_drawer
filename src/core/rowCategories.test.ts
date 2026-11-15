import { describe, expect, it } from "vitest";

import {
  defaultRowCategories,
  headerPrefixLength,
  ROW_CATEGORY_DATA,
  ROW_CATEGORY_HEADER,
  validateRowCategories,
} from "./rowCategories.ts";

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
