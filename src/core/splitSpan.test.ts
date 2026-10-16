import { describe, expect, it } from "vitest";

import { drawableSegments } from "./segments.ts";
import { splitColumnSpan, splitRowSpan } from "./splitSpan.ts";
import { removeSegment } from "./toggleSegment.ts";
import { gridIsValid } from "./validations.ts";
import {
  MIN_BOUNDARY_GAP_PT,
  type Grid,
  type SegmentRef,
  type ViewSize,
} from "./types.ts";

const view: ViewSize = { viewWidth: 100, viewHeight: 80 };

function baseGrid(): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    removedSegments: [],
  };
}

function segmentRefIsDrawable(grid: Grid, ref: SegmentRef): boolean {
  return drawableSegments(grid).some(
    (segment) =>
      segment.ref.axis === ref.axis &&
      segment.ref.rowIndex === ref.rowIndex &&
      segment.ref.columnIndex === ref.columnIndex,
  );
}

describe("splitColumnSpan", () => {
  it("splits the first, middle, and last column spans at the midpoint", () => {
    const first = splitColumnSpan(baseGrid(), 0);
    expect(first).toEqual({
      ok: true,
      value: {
        ...baseGrid(),
        colBoundaries: [0, 25, 50, 100],
      },
    });

    const middle = splitColumnSpan(baseGrid(), 1);
    expect(middle).toEqual({
      ok: true,
      value: {
        ...baseGrid(),
        colBoundaries: [0, 50, 75, 100],
      },
    });

    if (!first.ok || !middle.ok) return;
    expect(gridIsValid(first.value, view)).toBe(true);
    expect(gridIsValid(middle.value, view)).toBe(true);
  });

  it("keeps removals at columnIndex === s and shifts higher indices", () => {
    const atSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 0,
      columnIndex: 0,
    };
    const afterSpan: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 2,
    };
    let grid = baseGrid();
    for (const ref of [atSpan, afterSpan]) {
      const removed = removeSegment(grid, ref);
      expect(removed.ok).toBe(true);
      if (!removed.ok) return;
      grid = removed.value;
    }

    const split = splitColumnSpan(grid, 0);
    expect(split.ok).toBe(true);
    if (!split.ok) return;

    expect(split.value.removedSegments).toEqual([
      atSpan,
      { ...afterSpan, columnIndex: 3 },
    ]);
  });

  it("draws segments on the new boundary and new span", () => {
    const split = splitColumnSpan(baseGrid(), 0);
    expect(split.ok).toBe(true);
    if (!split.ok) return;

    const newVertical: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 1,
    };
    const newHorizontalOnLeftSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 0,
      columnIndex: 0,
    };
    const newHorizontalOnRightSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 0,
      columnIndex: 1,
    };

    expect(segmentRefIsDrawable(split.value, newVertical)).toBe(true);
    expect(segmentRefIsDrawable(split.value, newHorizontalOnLeftSpan)).toBe(
      true,
    );
    expect(segmentRefIsDrawable(split.value, newHorizontalOnRightSpan)).toBe(
      true,
    );
  });

  it("rejects out-of-range spans and spans narrower than two minimum gaps", () => {
    expect(splitColumnSpan(baseGrid(), -1)).toEqual({
      ok: false,
      reason: "span_out_of_range",
    });
    expect(splitColumnSpan(baseGrid(), 2)).toEqual({
      ok: false,
      reason: "span_out_of_range",
    });

    const narrow: Grid = {
      ...baseGrid(),
      colBoundaries: [0, 2 * MIN_BOUNDARY_GAP_PT - 0.01, 100],
    };
    expect(splitColumnSpan(narrow, 0)).toEqual({
      ok: false,
      reason: "span_too_narrow",
    });
  });
});

describe("splitRowSpan", () => {
  it("splits the first, middle, and last row spans at the midpoint", () => {
    const first = splitRowSpan(baseGrid(), 0);
    expect(first).toEqual({
      ok: true,
      value: {
        ...baseGrid(),
        rowBoundaries: [0, 20, 40, 80],
      },
    });

    const last = splitRowSpan(baseGrid(), 1);
    expect(last).toEqual({
      ok: true,
      value: {
        ...baseGrid(),
        rowBoundaries: [0, 40, 60, 80],
      },
    });

    if (!first.ok || !last.ok) return;
    expect(gridIsValid(first.value, view)).toBe(true);
    expect(gridIsValid(last.value, view)).toBe(true);
  });

  it("keeps removals at rowIndex === s and shifts higher indices", () => {
    const atSpan: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 0,
    };
    const afterSpan: SegmentRef = {
      axis: "horizontal",
      rowIndex: 2,
      columnIndex: 0,
    };
    let grid: Grid = {
      ...baseGrid(),
      rowBoundaries: [0, 20, 40, 80],
    };
    for (const ref of [atSpan, afterSpan]) {
      const removed = removeSegment(grid, ref);
      expect(removed.ok).toBe(true);
      if (!removed.ok) return;
      grid = removed.value;
    }

    const split = splitRowSpan(grid, 0);
    expect(split.ok).toBe(true);
    if (!split.ok) return;

    expect(split.value.removedSegments).toEqual([
      atSpan,
      { ...afterSpan, rowIndex: 3 },
    ]);
  });

  it("draws segments on the new boundary", () => {
    const split = splitRowSpan(baseGrid(), 0);
    expect(split.ok).toBe(true);
    if (!split.ok) return;

    expect(
      segmentRefIsDrawable(split.value, {
        axis: "horizontal",
        rowIndex: 1,
        columnIndex: 0,
      }),
    ).toBe(true);
  });
});
