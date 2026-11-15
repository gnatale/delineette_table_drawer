import { describe, expect, it } from "vitest";

import { rotatePages } from "./rotatePages.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import { DEFAULT_GRID_STYLE, type EditorState, type Grid } from "./types.ts";

function grid(id: string, pageIndex: number): Grid {
  return {
    id,
    pageIndex,
    colBoundaries: [0, 50],
    rowBoundaries: [0, 40],
    rowCategories: defaultRowCategories(1),
    removedSegments: [],
  };
}

function state(
  grids: Grid[],
  pageRotationOffsets: EditorState["pageRotationOffsets"],
): EditorState {
  return {
    grids,
    pageRotationOffsets,
    style: DEFAULT_GRID_STYLE,
  };
}

describe("rotatePages", () => {
  it("CW on a page with grids clears only that page", () => {
    const before = state([grid("a", 0), grid("b", 1), grid("c", 0)], [0, 0]);
    const after = rotatePages(before, [{ pageIndex: 0, pdfRotate: 0 }], "cw");
    expect(after).toEqual({
      grids: [grid("b", 1)],
      pageRotationOffsets: [90, 0],
      style: DEFAULT_GRID_STYLE,
    });
  });

  it("is a no-op when reset would leave effectiveRotate unchanged", () => {
    const before = state([grid("keep", 0)], [0]);
    expect(
      rotatePages(before, [{ pageIndex: 0, pdfRotate: 270 }], "reset"),
    ).toBe(before);
  });

  it("CW still applies when pdfRotate and offset wrap effective to 0", () => {
    const before = state([grid("gone", 0)], [90]);
    const after = rotatePages(before, [{ pageIndex: 0, pdfRotate: 270 }], "cw");
    expect(after.pageRotationOffsets).toEqual([180]);
    expect(after.grids).toEqual([]);
  });

  it("reset deletes grids only when effective rotation differs from pdfRotate", () => {
    const withOffset = state([grid("gone", 0), grid("stay", 1)], [180, 0]);
    const cleared = rotatePages(
      withOffset,
      [{ pageIndex: 0, pdfRotate: 0 }],
      "reset",
    );
    expect(cleared.grids).toEqual([grid("stay", 1)]);
    expect(cleared.pageRotationOffsets).toEqual([0, 0]);

    const alreadyZero = state([grid("keep", 0)], [0]);
    expect(
      rotatePages(alreadyZero, [{ pageIndex: 0, pdfRotate: 90 }], "reset"),
    ).toBe(alreadyZero);
  });

  it("leaves other pages' grids and offsets unchanged", () => {
    const before = state([grid("p1", 1), grid("p2", 2)], [0, 90, 180]);
    const after = rotatePages(before, [{ pageIndex: 1, pdfRotate: 0 }], "ccw");
    expect(after.grids).toEqual([grid("p2", 2)]);
    expect(after.pageRotationOffsets).toEqual([0, 0, 180]);
  });

  it("CCW adds 270° to the stored offset", () => {
    const before = state([], [90]);
    const after = rotatePages(before, [{ pageIndex: 0, pdfRotate: 0 }], "ccw");
    expect(after.pageRotationOffsets).toEqual([0]);
    expect(after.grids).toEqual([]);
  });

  it("throws RangeError for an out-of-range pageIndex", () => {
    const before = state([], [0]);
    expect(() =>
      rotatePages(before, [{ pageIndex: 1, pdfRotate: 0 }], "cw"),
    ).toThrow(RangeError);
    expect(() =>
      rotatePages(before, [{ pageIndex: -1, pdfRotate: 0 }], "cw"),
    ).toThrow(RangeError);
  });
});
