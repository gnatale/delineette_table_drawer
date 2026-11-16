import { describe, expect, it, vi } from "vitest";

import { ROW_CATEGORY_DATA, ROW_CATEGORY_HEADER } from "../rowCategories.ts";
import type { Grid, TextRun } from "../types.ts";
import { applySimilarTables } from "./applySimilarTables.ts";

const VIEW_W = 600;
const VIEW_H = 200;

function run(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  text: string,
): TextRun {
  return { xMin, xMax, yMin, yMax, text };
}

function sourceGrid(pageIndex = 0): Grid {
  return {
    id: "source",
    pageIndex,
    colBoundaries: [50, 150, 250],
    rowBoundaries: [0, 25, 50],
    rowCategories: [[ROW_CATEGORY_HEADER], [ROW_CATEGORY_DATA]],
    removedSegments: [],
  };
}

/** Two four-character runs (10 pt per char) in different x bands so each
 * source table row gets a distinct vector. */
function pairTableRuns(yHeader: number, yData: number): TextRun[] {
  return [
    run(100, 140, yHeader - 3, yHeader + 3, "AAAA"),
    run(200, 240, yData - 3, yData + 3, "BBBB"),
  ];
}

describe("applySimilarTables", () => {
  it("drops a match on the source page and adds the same table on another page", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    let n = 0;
    const added = applySimilarTables({
      source,
      pages: [
        { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
        { pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source],
      allocateId: () => `new-${++n}`,
    });
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      id: "new-1",
      pageIndex: 1,
      colBoundaries: source.colBoundaries,
    });
  });

  it("keeps a candidate beside an existing grid in the same y band", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    const page0 = { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs };
    const blocker: Grid = {
      id: "right",
      pageIndex: 1,
      colBoundaries: [400, 500, 600],
      rowBoundaries: [0, 25, 50],
      rowCategories: [[ROW_CATEGORY_HEADER], [ROW_CATEGORY_DATA]],
      removedSegments: [],
    };
    const added = applySimilarTables({
      source,
      pages: [
        page0,
        { pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source, blocker],
      allocateId: () => "new",
    });
    expect(added).toHaveLength(1);
  });

  it("drops a candidate that overlaps another grid on the page", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    const page0 = { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs };
    const blocker: Grid = {
      id: "overlap",
      pageIndex: 1,
      colBoundaries: [50, 150, 250],
      rowBoundaries: [0, 25, 50],
      rowCategories: [[ROW_CATEGORY_HEADER], [ROW_CATEGORY_DATA]],
      removedSegments: [],
    };
    const added = applySimilarTables({
      source,
      pages: [
        page0,
        { pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source, blocker],
      allocateId: () => "new",
    });
    expect(added).toHaveLength(0);
  });

  it("keeps the upper candidate when two overlap and allocates one id", () => {
    const source = sourceGrid(0);
    const runs = [...pairTableRuns(15, 35), ...pairTableRuns(43, 63)];
    const page0 = { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs };
    const allocateId = vi.fn(() => "new");
    const added = applySimilarTables({
      source,
      pages: [
        page0,
        { pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source],
      allocateId,
    });
    expect(added).toHaveLength(1);
    expect(allocateId).toHaveBeenCalledTimes(1);
    expect(added[0]!.pageIndex).toBe(1);
    expect(added[0]!.rowBoundaries[0]).toBeLessThan(30);
  });

  it("ignores pages with a different view width", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    const added = applySimilarTables({
      source,
      pages: [
        { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
        { pageIndex: 1, viewWidth: 500, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source],
      allocateId: () => "new",
    });
    expect(added).toHaveLength(0);
  });

  it("returns nothing when the source page has no usable character width", () => {
    const source = sourceGrid(0);
    const allocateId = vi.fn(() => "new");
    const added = applySimilarTables({
      source,
      pages: [
        { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs: [] },
      ],
      existingGrids: [source],
      allocateId,
    });
    expect(added).toEqual([]);
    expect(allocateId).not.toHaveBeenCalled();
  });

  it("processes pages by pageIndex even when input order differs", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    const ids: string[] = [];
    const added = applySimilarTables({
      source,
      pages: [
        { pageIndex: 2, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
        { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
        { pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
      ],
      existingGrids: [source],
      allocateId: () => {
        const id = `p${ids.length}`;
        ids.push(id);
        return id;
      },
    });
    expect(added.map((g) => g.pageIndex)).toEqual([1, 2]);
    expect(added.map((g) => g.id)).toEqual(["p0", "p1"]);
  });

  it("throws when the source page is missing or duplicated", () => {
    const source = sourceGrid(0);
    const runs = pairTableRuns(15, 35);
    expect(() =>
      applySimilarTables({
        source,
        pages: [{ pageIndex: 1, viewWidth: VIEW_W, viewHeight: VIEW_H, runs }],
        existingGrids: [source],
        allocateId: () => "x",
      }),
    ).toThrow(/source page missing/);
    expect(() =>
      applySimilarTables({
        source,
        pages: [
          { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
          { pageIndex: 0, viewWidth: VIEW_W, viewHeight: VIEW_H, runs },
        ],
        existingGrids: [source],
        allocateId: () => "x",
      }),
    ).toThrow(/duplicate pageIndex/);
  });
});
