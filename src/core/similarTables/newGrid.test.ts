import { describe, expect, it } from "vitest";

import { ROW_CATEGORY_DATA, ROW_CATEGORY_HEADER } from "../rowCategories.ts";
import type { SegmentRef } from "../types.ts";
import { MIN_BOUNDARY_GAP_PT } from "../types.ts";
import { newGridFromRange } from "./newGrid.ts";
import type { PageRow } from "./pageRows.ts";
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

function vertical(rowIndex: number, columnIndex: number): SegmentRef {
  return { axis: "vertical", rowIndex, columnIndex };
}

function horizontal(rowIndex: number, columnIndex: number): SegmentRef {
  return { axis: "horizontal", rowIndex, columnIndex };
}

describe("newGridFromRange", () => {
  const sourceCols = [0, 100, 200, 300];
  const sourceCategories = [
    [ROW_CATEGORY_HEADER],
    [ROW_CATEGORY_DATA],
    [ROW_CATEGORY_DATA],
  ];
  const sourceRemoved: SegmentRef[] = [
    vertical(2, 1),
    horizontal(2, 0),
    horizontal(3, 0),
  ];

  it("copies colBoundaries without aliasing the source array", () => {
    const range: TableRange = {
      parts: [{ kind: "recognized", span: span(0, 1, 0) }],
    };
    const result = newGridFromRange({
      range,
      pageRows: [pageRow(10, 20)],
      sourceColBoundaries: sourceCols,
      sourceRowCategories: sourceCategories,
      sourceRemovedSegments: [],
      viewHeight: 100,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.colBoundaries).toEqual(sourceCols);
      expect(result.value.colBoundaries).not.toBe(sourceCols);
    }
  });

  it("returns span_too_short when boundaries do not fit", () => {
    const range: TableRange = {
      parts: [
        { kind: "recognized", span: span(0, 1, 0) },
        { kind: "recognized", span: span(1, 1, 1) },
      ],
    };
    const result = newGridFromRange({
      range,
      pageRows: [pageRow(0, 2), pageRow(3, 5)],
      sourceColBoundaries: sourceCols,
      sourceRowCategories: sourceCategories,
      sourceRemovedSegments: [],
      viewHeight: 7,
    });
    expect(result).toMatchObject({
      ok: false,
      reason: "span_too_short",
      rowCount: 2,
      minSpan: 2 * MIN_BOUNDARY_GAP_PT,
    });
  });

  it("builds the section 16 example with categories and removals", () => {
    const pageRows = [
      pageRow(0, 10),
      pageRow(12, 20),
      pageRow(22, 28),
      pageRow(30, 36),
      pageRow(38, 42),
      pageRow(50, 58),
    ];
    const range: TableRange = {
      parts: [
        { kind: "recognized", span: span(0, 1, 0) },
        { kind: "recognized", span: span(1, 1, 1) },
        { kind: "recognized", span: span(2, 2, 2) },
        { kind: "unmatched", pageRowIndex: 4 },
        { kind: "recognized", span: span(5, 1, 1) },
      ],
    };
    const result = newGridFromRange({
      range,
      pageRows,
      sourceColBoundaries: sourceCols,
      sourceRowCategories: sourceCategories,
      sourceRemovedSegments: sourceRemoved,
      viewHeight: 200,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.rowCategories).toEqual([
      [ROW_CATEGORY_HEADER],
      [ROW_CATEGORY_DATA],
      [ROW_CATEGORY_DATA],
      [ROW_CATEGORY_DATA],
      [ROW_CATEGORY_DATA],
    ]);
    expect(result.value.removedSegments).toEqual([
      vertical(2, 1),
      horizontal(2, 0),
    ]);
    expect(result.value.rowBoundaries).toHaveLength(6);
  });
});
