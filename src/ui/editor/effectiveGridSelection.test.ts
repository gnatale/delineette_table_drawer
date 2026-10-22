import { describe, expect, it } from "vitest";

import type { Grid } from "../../core/types.ts";
import { effectiveGridSelection } from "./effectiveGridSelection.ts";

function grid(overrides: Partial<Grid> = {}): Grid {
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 100, 200],
    rowBoundaries: [0, 80, 160],
    removedSegments: [],
    ...overrides,
  };
}

describe("effectiveGridSelection", () => {
  it("returns null without selection", () => {
    expect(effectiveGridSelection([grid()], null)).toBeNull();
  });

  it("returns null when the grid id is missing", () => {
    expect(
      effectiveGridSelection([grid()], {
        gridId: "missing",
        rowSpan: 0,
        columnSpan: 0,
      }),
    ).toBeNull();
  });

  it("keeps in-range selection unchanged", () => {
    const selection = { gridId: "g1", rowSpan: 1, columnSpan: 0 };
    expect(effectiveGridSelection([grid()], selection)).toBe(selection);
  });

  it("clamps span indices at both ends", () => {
    expect(
      effectiveGridSelection([grid()], {
        gridId: "g1",
        rowSpan: -3,
        columnSpan: 99,
      }),
    ).toEqual({ gridId: "g1", rowSpan: 0, columnSpan: 1 });
  });
});
