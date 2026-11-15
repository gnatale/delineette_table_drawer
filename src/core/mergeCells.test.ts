import { describe, expect, it } from "vitest";

import {
  singleCellRangeFromSpan,
  interiorSegmentRefs,
  mergeCells,
  mergedGroupAt,
  unmergeCells,
} from "./mergeCells.ts";
import { removeSegment } from "./toggleSegment.ts";
import type { Grid, SegmentRef } from "./types.ts";

import { defaultRowCategories } from "./rowCategories.ts";

function threeByThree(removedSegments: SegmentRef[] = []): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 30, 60, 90],
    rowBoundaries: [0, 30, 60, 90],
    rowCategories: defaultRowCategories(3),
    removedSegments,
  };
}

const verticalBetweenCol0And1: SegmentRef = {
  axis: "vertical",
  rowIndex: 0,
  columnIndex: 1,
};

describe("interiorSegmentRefs", () => {
  it("lists two interior segments for a 1×2 horizontal merge", () => {
    const refs = interiorSegmentRefs({
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(refs).toEqual([{ axis: "vertical", rowIndex: 0, columnIndex: 1 }]);
  });

  it("lists interior segments for a 2×3 merge", () => {
    const refs = interiorSegmentRefs({
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 2,
    });
    expect(refs).toHaveLength(7);
  });
});

describe("mergeCells", () => {
  it("merges a 2×3 rectangle", () => {
    const range = {
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 2,
    };
    const result = mergeCells(threeByThree(), range);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.range).toEqual(range);
    expect(result.value.removedSegments).toEqual(interiorSegmentRefs(range));
  });

  it("rejects a single cell", () => {
    expect(
      mergeCells(threeByThree(), singleCellRangeFromSpan(1, 1)),
    ).toMatchObject({ ok: false, reason: "single_cell" });
  });

  it("rejects a merge that would leave a non-rectangular component", () => {
    let grid = threeByThree();
    const rowMerge = mergeCells(grid, {
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(rowMerge.ok).toBe(true);
    if (!rowMerge.ok) return;
    grid = rowMerge.value;

    const colMerge = mergeCells(grid, {
      rowStart: 0,
      rowEnd: 1,
      columnStart: 1,
      columnEnd: 1,
    });
    expect(colMerge).toMatchObject({ ok: false, reason: "not_a_rectangle" });
  });

  it("expands the range when new segments complete an existing partial merge", () => {
    let grid = threeByThree();
    const first = mergeCells(grid, {
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    grid = first.value;

    const second = mergeCells(grid, {
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.range).toEqual({
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });
  });
});

describe("unmergeCells", () => {
  it("restores interior segments after merge", () => {
    const range = {
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    };
    const merged = mergeCells(threeByThree(), range);
    expect(merged.ok).toBe(true);
    if (!merged.ok) return;

    const restored = unmergeCells(merged.value, range);
    expect(restored).toEqual({ ok: true, value: threeByThree() });
  });
});

describe("mergedGroupAt", () => {
  it("returns a 1×1 range for an unmerged cell", () => {
    expect(mergedGroupAt(threeByThree(), 1, 2)).toEqual(
      singleCellRangeFromSpan(1, 2),
    );
  });

  it("returns the merged rectangle when two cells share a removed segment", () => {
    const removed = removeSegment(threeByThree(), verticalBetweenCol0And1);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;

    expect(mergedGroupAt(removed.value, 0, 0)).toEqual({
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(mergedGroupAt(removed.value, 0, 1)).toEqual({
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
  });

  it("returns null for a non-rectangular removed pattern", () => {
    const removed = removeSegment(threeByThree(), verticalBetweenCol0And1);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    const horizontal: SegmentRef = {
      axis: "horizontal",
      rowIndex: 1,
      columnIndex: 1,
    };
    const lShape = removeSegment(removed.value, horizontal);
    expect(lShape.ok).toBe(true);
    if (!lShape.ok) return;

    expect(mergedGroupAt(lShape.value, 0, 0)).toBeNull();
  });
});
