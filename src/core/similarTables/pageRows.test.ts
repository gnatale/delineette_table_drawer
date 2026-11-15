import { describe, expect, it } from "vitest";

import { MIN_BOUNDARY_GAP_PT } from "../types.ts";
import type { TextRun } from "../types.ts";
import { pageRowsFromRuns } from "./pageRows.ts";

function run(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  text = "x",
): TextRun {
  return { xMin, xMax, yMin, yMax, text };
}

const VIEW_W = 600;

describe("pageRowsFromRuns", () => {
  it("clusters anchors within tolerance into one full-width row", () => {
    const rows = pageRowsFromRuns(
      [run(10, 80, 10, 20), run(100, 200, 12, 22)],
      VIEW_W,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.xMin).toBe(0);
    expect(rows[0]!.xMax).toBe(VIEW_W);
    expect(rows[0]!.yMin).toBe(10);
    expect(rows[0]!.yMax).toBe(22);
    expect(rows[0]!.runs).toHaveLength(2);
  });

  it("starts a new row when anchor is not within tolerance of the cluster first run", () => {
    const rows = pageRowsFromRuns(
      [run(0, 50, 10, 20), run(60, 100, 12, 22), run(0, 50, 18, 28)],
      VIEW_W,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.runs).toHaveLength(2);
    expect(rows[1]!.runs).toHaveLength(1);
    expect(rows[1]!.runs[0]!.yMin).toBe(18);
  });

  it("joins at 1.9 anchor gap but not at 2 when height is 1", () => {
    const join = pageRowsFromRuns(
      [run(0, 10, 0, 1), run(20, 30, 1.9, 2.9)],
      VIEW_W,
    );
    expect(join).toHaveLength(1);

    const split = pageRowsFromRuns(
      [run(0, 10, 0, 1), run(20, 30, 2, 3)],
      VIEW_W,
    );
    expect(split).toHaveLength(2);
  });

  it("does not merge rows closer than MIN_BOUNDARY_GAP_PT", () => {
    const gap = MIN_BOUNDARY_GAP_PT - 1;
    const rows = pageRowsFromRuns(
      [run(0, 100, 10, 20), run(0, 100, 10 + 20 + gap, 20 + 20 + gap)],
      VIEW_W,
    );
    expect(rows).toHaveLength(2);
  });

  it("keeps a tall overlapping run in its anchor row", () => {
    const rows = pageRowsFromRuns(
      [run(0, 80, 10, 50), run(100, 200, 45, 55)],
      VIEW_W,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.runs).toHaveLength(1);
    expect(rows[0]!.yMax).toBe(50);
    expect(rows[1]!.runs[0]!.yMin).toBe(45);
  });

  it("returns rows top to bottom by increasing y", () => {
    const rows = pageRowsFromRuns(
      [run(0, 50, 50, 60), run(0, 50, 10, 20), run(0, 50, 30, 40)],
      VIEW_W,
    );
    expect(rows.map((r) => r.yMin)).toEqual([10, 30, 50]);
  });

  it("returns [] for empty or all-invalid runs", () => {
    expect(pageRowsFromRuns([], VIEW_W)).toEqual([]);
    expect(pageRowsFromRuns([run(1, 1, 0, 10)], VIEW_W)).toEqual([]);
  });

  it("throws for non-finite or negative viewWidth", () => {
    expect(() => pageRowsFromRuns([], Number.NaN)).toThrow(RangeError);
    expect(() => pageRowsFromRuns([], -1)).toThrow(RangeError);
  });
});
