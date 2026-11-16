import { describe, expect, it } from "vitest";

import { MIN_BOUNDARY_GAP_PT } from "../types.ts";
import {
  OUTER_BORDER_PAD_PT,
  rowBoundariesForFoldedRows,
} from "./newRowBoundaries.ts";

describe("rowBoundariesForFoldedRows validation", () => {
  it("throws when viewHeight or rows is invalid", () => {
    expect(() =>
      rowBoundariesForFoldedRows([{ textTop: 0, textBottom: 10 }], -1),
    ).toThrow(RangeError);
    expect(() => rowBoundariesForFoldedRows([], 100)).toThrow(RangeError);
  });
});

describe("rowBoundariesForFoldedRows geometry", () => {
  it("places outer borders 4 pt outside first and last text", () => {
    const result = rowBoundariesForFoldedRows(
      [{ textTop: 10, textBottom: 20 }],
      100,
    );
    expect(result).toEqual({
      ok: true,
      boundaries: [10 - OUTER_BORDER_PAD_PT, 20 + OUTER_BORDER_PAD_PT],
    });
  });

  it("places an internal line at the midpoint", () => {
    const result = rowBoundariesForFoldedRows(
      [
        { textTop: 0, textBottom: 10 },
        { textTop: 20, textBottom: 30 },
      ],
      100,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.boundaries).toEqual([0, 15, 34]);
    }
  });

  it("returns span_too_short with debug fields when clamped span is too small", () => {
    const result = rowBoundariesForFoldedRows(
      [
        { textTop: 0, textBottom: 2 },
        { textTop: 3, textBottom: 5 },
      ],
      7,
    );
    expect(result).toEqual({
      ok: false,
      reason: "span_too_short",
      top: 0,
      bottom: 7,
      rowCount: 2,
      minSpan: 2 * MIN_BOUNDARY_GAP_PT,
    });
  });

  it("keeps a pair when view height allows equal 4 pt gaps after clamp repair", () => {
    const result = rowBoundariesForFoldedRows(
      [
        { textTop: 0, textBottom: 2 },
        { textTop: 3, textBottom: 5 },
      ],
      8,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.boundaries).toEqual([0, 4, 8]);
    }
  });

  it("widens a 1 pt gap between midpoints to 4 pt and keeps order", () => {
    const result = rowBoundariesForFoldedRows(
      [
        { textTop: 0, textBottom: 10 },
        { textTop: 10.5, textBottom: 11 },
        { textTop: 12, textBottom: 30 },
      ],
      100,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const b = result.boundaries;
      for (let i = 1; i < b.length; i++) {
        expect(b[i]! - b[i - 1]!).toBeGreaterThanOrEqual(MIN_BOUNDARY_GAP_PT);
      }
      expect(b[2]! - b[1]!).toBe(MIN_BOUNDARY_GAP_PT);
    }
  });
});
