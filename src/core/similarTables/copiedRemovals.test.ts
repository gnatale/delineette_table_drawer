import { describe, expect, it } from "vitest";

import type { SegmentRef } from "../types.ts";
import { removedSegmentsForFoldedRows } from "./copiedRemovals.ts";

function vertical(rowIndex: number, columnIndex: number): SegmentRef {
  return { axis: "vertical", rowIndex, columnIndex };
}

function horizontal(rowIndex: number, columnIndex: number): SegmentRef {
  return { axis: "horizontal", rowIndex, columnIndex };
}

describe("removedSegmentsForFoldedRows vertical", () => {
  it("copies vertical removals on matched rows only", () => {
    const source = [vertical(2, 1), vertical(0, 0)];
    const rows = [
      { sourceRowIndex: 0 },
      { sourceRowIndex: 2 },
      { sourceRowIndex: null },
    ];
    expect(removedSegmentsForFoldedRows(rows, source)).toEqual([
      vertical(0, 0),
      vertical(1, 1),
    ]);
  });
});

describe("removedSegmentsForFoldedRows horizontal", () => {
  it("removes on the boundary when source has below-p and above-q", () => {
    const source = [horizontal(2, 0)];
    const rows = [{ sourceRowIndex: 1 }, { sourceRowIndex: 2 }];
    expect(removedSegmentsForFoldedRows(rows, source)).toEqual([
      horizontal(1, 0),
    ]);
  });

  it("does not remove when upper or lower row is unmatched", () => {
    const source = [horizontal(2, 0), horizontal(1, 0)];
    expect(
      removedSegmentsForFoldedRows(
        [{ sourceRowIndex: 1 }, { sourceRowIndex: null }],
        source,
      ),
    ).toEqual([]);
    expect(
      removedSegmentsForFoldedRows(
        [{ sourceRowIndex: null }, { sourceRowIndex: 2 }],
        source,
      ),
    ).toEqual([]);
  });

  it("requires both upper and lower on the same source row when p equals q", () => {
    const both = [horizontal(2, 0), horizontal(3, 0)];
    const onlyBelow = [horizontal(3, 0)];
    const onlyAbove = [horizontal(2, 0)];
    const rows = [{ sourceRowIndex: 2 }, { sourceRowIndex: 2 }];
    expect(removedSegmentsForFoldedRows(rows, both)).toEqual([
      horizontal(1, 0),
    ]);
    expect(removedSegmentsForFoldedRows(rows, onlyBelow)).toEqual([]);
    expect(removedSegmentsForFoldedRows(rows, onlyAbove)).toEqual([]);
  });

  it("allows non-neighbor source rows", () => {
    const source = [horizontal(2, 1), horizontal(4, 1)];
    const rows = [{ sourceRowIndex: 1 }, { sourceRowIndex: 4 }];
    expect(removedSegmentsForFoldedRows(rows, source)).toEqual([
      horizontal(1, 1),
    ]);
  });

  it("emits each horizontal removal once when source lists duplicates", () => {
    const source = [horizontal(2, 0), horizontal(2, 0)];
    const rows = [{ sourceRowIndex: 1 }, { sourceRowIndex: 2 }];
    expect(removedSegmentsForFoldedRows(rows, source)).toEqual([
      horizontal(1, 0),
    ]);
  });
});

describe("removedSegmentsForFoldedRows worked example", () => {
  it("matches section 16 removal pattern for five new rows", () => {
    const source = [vertical(2, 1), horizontal(2, 0), horizontal(3, 0)];
    const rows = [
      { sourceRowIndex: 0 },
      { sourceRowIndex: 1 },
      { sourceRowIndex: 2 },
      { sourceRowIndex: null },
      { sourceRowIndex: 1 },
    ];
    expect(removedSegmentsForFoldedRows(rows, source)).toEqual([
      vertical(2, 1),
      horizontal(2, 0),
    ]);
  });
});
