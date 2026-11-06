import { describe, expect, it } from "vitest";

import { suggestGridFromText } from "./suggestGrid.ts";
import { MIN_BOUNDARY_GAP_PT } from "./types.ts";
import type { Rect } from "./types.ts";

function box(xMin: number, xMax: number, yMin: number, yMax: number): Rect {
  return { xMin, xMax, yMin, yMax };
}

const table = box(0, 200, 0, 100);

describe("suggestGridFromText — input validation", () => {
  it("returns no_text when nothing overlaps the bbox", () => {
    const result = suggestGridFromText([box(300, 320, 10, 20)], table);
    expect(result).toEqual({ ok: false, reason: "no_text" });
  });

  it("ignores items outside the bbox", () => {
    const result = suggestGridFromText(
      [box(300, 320, 10, 20), box(0, 200, 10, 20)],
      table,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rowBoundaries).toEqual([0, 100]);
      expect(result.colBoundaries).toEqual([0, 200]);
    }
  });

  it("returns bbox_too_small when either side is under MIN_BOUNDARY_GAP_PT", () => {
    expect(suggestGridFromText([box(0, 10, 0, 10)], box(0, 3, 0, 50))).toEqual({
      ok: false,
      reason: "bbox_too_small",
    });
    expect(suggestGridFromText([box(0, 10, 0, 10)], box(0, 50, 0, 3))).toEqual({
      ok: false,
      reason: "bbox_too_small",
    });
  });

  it("normalizes an inverted bbox", () => {
    const result = suggestGridFromText([box(10, 40, 10, 20)], {
      xMin: 200,
      xMax: 0,
      yMin: 100,
      yMax: 0,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.colBoundaries[0]).toBe(0);
      expect(result.colBoundaries.at(-1)).toBe(200);
      expect(result.rowBoundaries[0]).toBe(0);
      expect(result.rowBoundaries.at(-1)).toBe(100);
    }
  });

  it("throws when bbox coordinates are non-finite", () => {
    expect(() =>
      suggestGridFromText([], {
        xMin: Number.NaN,
        xMax: 1,
        yMin: 0,
        yMax: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe("suggestGridFromText — rows and columns", () => {
  it("places row midpoints and gutter centers for a 2×2 word layout", () => {
    const items = [
      box(0, 40, 10, 20),
      box(110, 200, 10, 20),
      box(0, 40, 50, 60),
      box(110, 200, 50, 60),
    ];
    const result = suggestGridFromText(items, table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rowBoundaries).toEqual([0, 35, 100]);
      expect(result.colBoundaries).toEqual([0, 75, 200]);
    }
  });

  it("clusters anchors within tolerance into one row", () => {
    const items = [
      box(10, 30, 10, 20),
      box(40, 60, 12, 22),
      box(10, 30, 50, 60),
    ];
    const result = suggestGridFromText(items, table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rowBoundaries).toHaveLength(3);
      expect(result.rowBoundaries[0]).toBe(0);
      expect(result.rowBoundaries[2]).toBe(100);
    }
  });

  it("recomputes row boundary after merging a too-small gap", () => {
    const items = [
      box(0, 200, 10, 11),
      box(0, 200, 13, 14),
      box(0, 200, 15, 16),
      box(0, 200, 80, 90),
    ];
    const result = suggestGridFromText(items, table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rowBoundaries).not.toContain(12);
      expect(result.rowBoundaries[1]).toBeCloseTo(14.5, 5);
      expect(result.rowBoundaries[2]).toBeCloseTo(48, 5);
    }
  });

  it("ignores gutters narrower than MIN_BOUNDARY_GAP_PT", () => {
    const gap = MIN_BOUNDARY_GAP_PT - 0.5;
    const items = [box(0, 50, 10, 20), box(50 + gap, 200, 10, 20)];
    const result = suggestGridFromText(items, table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.colBoundaries).toEqual([0, 200]);
    }
  });

  it("does not treat wide side margins as column gutters", () => {
    const items = [box(40, 80, 10, 20), box(100, 140, 10, 20)];
    const result = suggestGridFromText(items, table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      /* Interior gap 80–100 only; centers in left/right margin are ignored. */
      expect(result.colBoundaries).toEqual([0, 90, 200]);
    }
  });

  it("drops an interior gutter center too close to the left edge", () => {
    /* Bbox x 100–400; clamped coverage leaves a 4 pt gutter 101–105 (center 103)
     * plus a real gutter 200–220 (center 210). The narrow gutter’s center is
     * dropped by enforceColumnMinGap; the outer pair stays 100 / 400. */
    const insetTable = box(100, 400, 0, 100);
    const items = [
      box(99, 101, 10, 20),
      box(105, 200, 10, 20),
      box(220, 380, 10, 20),
    ];
    const result = suggestGridFromText(items, insetTable);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.colBoundaries).toEqual([100, 210, 400]);
    }
  });

  it("succeeds with a single full-width column and full-height row", () => {
    const result = suggestGridFromText([box(0, 200, 30, 70)], table);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.colBoundaries).toEqual([0, 200]);
      expect(result.rowBoundaries).toEqual([0, 100]);
    }
  });
});
