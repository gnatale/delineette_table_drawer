import { describe, expect, it } from "vitest";

import { ROW_CATEGORY_DATA, ROW_CATEGORY_HEADER } from "../rowCategories.ts";
import type { PageRow } from "./pageRows.ts";
import { foldedRowsFromRange } from "./foldedRows.ts";
import type { RecognizedSpan } from "./recognition.ts";
import type { TableRange } from "./tableRanges.ts";

const VIEW_W = 600;

function pageRow(yMin: number, yMax: number): PageRow {
  return { xMin: 0, xMax: VIEW_W, yMin, yMax, runs: [] };
}

function span(
  start: number,
  length: number,
  tableRowIndex: number,
): RecognizedSpan {
  return { start, length, tableRowIndex, cosine: 1 };
}

function range(parts: TableRange["parts"]): TableRange {
  return { parts };
}

describe("foldedRowsFromRange", () => {
  const categories = [
    [ROW_CATEGORY_HEADER],
    [ROW_CATEGORY_DATA],
    [ROW_CATEGORY_DATA],
  ];

  it("throws when parts is empty", () => {
    expect(() => foldedRowsFromRange(range([]), [], categories)).toThrow(
      RangeError,
    );
  });

  it("throws when a span lies outside page rows or source categories", () => {
    const rows = [pageRow(0, 10)];
    expect(() =>
      foldedRowsFromRange(
        range([{ kind: "recognized", span: span(0, 2, 0) }]),
        rows,
        categories,
      ),
    ).toThrow(RangeError);
    expect(() =>
      foldedRowsFromRange(
        range([{ kind: "recognized", span: span(0, 1, 9) }]),
        rows,
        categories,
      ),
    ).toThrow(RangeError);
  });

  it("throws when unmatched pageRowIndex is out of range", () => {
    expect(() =>
      foldedRowsFromRange(
        range([{ kind: "unmatched", pageRowIndex: 1 }]),
        [pageRow(0, 10)],
        categories,
      ),
    ).toThrow(RangeError);
  });

  it("folds a length-2 span into one row with combined text extents", () => {
    const rows = [pageRow(0, 10), pageRow(12, 20), pageRow(22, 30)];
    const folded = foldedRowsFromRange(
      range([
        { kind: "recognized", span: span(1, 2, 2) },
        { kind: "unmatched", pageRowIndex: 0 },
      ]),
      rows,
      categories,
    );
    expect(folded).toHaveLength(2);
    expect(folded[0]).toEqual({
      pageRowIndices: [1, 2],
      sourceRowIndex: 2,
      textTop: 12,
      textBottom: 30,
      rowCategories: [ROW_CATEGORY_DATA],
    });
    expect(folded[0]!.rowCategories).not.toBe(categories[2]);
    expect(folded[1]).toEqual({
      pageRowIndices: [0],
      sourceRowIndex: null,
      textTop: 0,
      textBottom: 10,
      rowCategories: [ROW_CATEGORY_DATA],
    });
  });
});
