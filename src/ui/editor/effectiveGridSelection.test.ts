import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "../../core/rowCategories.ts";
import type { Grid } from "../../core/types.ts";
import { effectiveGridSelection } from "./effectiveGridSelection.ts";

function grid(): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    rowCategories: defaultRowCategories(2),
    removedSegments: [],
  };
}

describe("effectiveGridSelection", () => {
  it("returns null when selection is null", () => {
    expect(effectiveGridSelection([grid()], null)).toBeNull();
  });

  it("drops selection when the grid id is missing", () => {
    expect(
      effectiveGridSelection([grid()], {
        gridId: "missing",
        rowStart: 0,
        rowEnd: 0,
        columnStart: 0,
        columnEnd: 0,
      }),
    ).toBeNull();
  });

  it("keeps in-range selection unchanged", () => {
    const selection = {
      gridId: "g1",
      rowStart: 1,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 0,
    };
    expect(effectiveGridSelection([grid()], selection)).toBe(selection);
  });

  it("clamps and orders out-of-range indexes", () => {
    expect(
      effectiveGridSelection([grid()], {
        gridId: "g1",
        rowStart: -3,
        rowEnd: 99,
        columnStart: 2,
        columnEnd: -1,
      }),
    ).toEqual({
      gridId: "g1",
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });
  });
});
