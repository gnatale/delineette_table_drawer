import { describe, expect, it } from "vitest";

import { drawableSegments } from "./segments.ts";
import {
  removeSegment,
  restoreSegment,
  toggleSegment,
} from "./toggleSegment.ts";
import type { Grid, SegmentRef } from "./types.ts";

import { defaultRowCategories } from "./rowCategories.ts";

function grid(removedSegments: SegmentRef[] = []): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    rowCategories: defaultRowCategories(2),
    removedSegments,
  };
}

const outerVertical: SegmentRef = {
  axis: "vertical",
  rowIndex: 0,
  columnIndex: 0,
};

describe("removeSegment and restoreSegment", () => {
  it("round-trips a removal on an outer border", () => {
    const removed = removeSegment(grid(), outerVertical);
    expect(removed.ok).toBe(true);
    /* this if and similar ones in this file are only needed 
    to narrow the type for TS type checking */
    if (!removed.ok) return;

    expect(drawableSegments(removed.value)).toHaveLength(
      drawableSegments(grid()).length - 1,
    );

    const restored = restoreSegment(removed.value, outerVertical);
    expect(restored).toEqual({ ok: true, value: grid() });
  });

  it("does not duplicate when removing twice", () => {
    const once = removeSegment(grid(), outerVertical);
    expect(once.ok).toBe(true);
    if (!once.ok) return;

    const twice = removeSegment(once.value, outerVertical);
    expect(twice.ok).toBe(true);
    if (!twice.ok) return;

    expect(twice.value.removedSegments).toHaveLength(1);
    expect(twice.value.removedSegments[0]).toEqual(outerVertical);
  });

  it("rejects out-of-range refs and restore without removal", () => {
    const badRef: SegmentRef = {
      axis: "vertical",
      rowIndex: 99,
      columnIndex: 0,
    };
    expect(removeSegment(grid(), badRef).ok).toBe(false);
    expect(restoreSegment(grid(), outerVertical)).toEqual({
      ok: false,
      reason: "segment_not_removed",
    });
  });
});

describe("toggleSegment", () => {
  it("removes then restores the same ref", () => {
    const first = toggleSegment(grid(), outerVertical);
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = toggleSegment(first.value, outerVertical);
    expect(second).toEqual({ ok: true, value: grid() });
  });
});
