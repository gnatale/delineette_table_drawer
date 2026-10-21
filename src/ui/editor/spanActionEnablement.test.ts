import { describe, expect, it } from "vitest";

import type { Grid } from "../../core/types.ts";
import { spanActionEnablement } from "./spanActionEnablement.ts";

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

describe("spanActionEnablement", () => {
  it("disables all actions without selection", () => {
    expect(spanActionEnablement([grid()], null)).toEqual({
      splitRowEnabled: false,
      splitColumnEnabled: false,
      removeRowEnabled: false,
      removeColumnEnabled: false,
    });
  });

  it("enables split and remove when spans are wide enough", () => {
    const flags = spanActionEnablement([grid()], {
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
    expect(flags).toEqual({
      splitRowEnabled: true,
      splitColumnEnabled: true,
      removeRowEnabled: true,
      removeColumnEnabled: true,
    });
  });

  it("disables split when the selected span is too narrow", () => {
    const narrow = grid({
      colBoundaries: [0, 7, 200],
      rowBoundaries: [0, 7, 160],
    });
    const flags = spanActionEnablement([narrow], {
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
    expect(flags.splitRowEnabled).toBe(false);
    expect(flags.splitColumnEnabled).toBe(false);
    expect(flags.removeRowEnabled).toBe(true);
    expect(flags.removeColumnEnabled).toBe(true);
  });

  it("disables remove when only one span remains on an axis", () => {
    const singleRow = grid({ rowBoundaries: [0, 160] });
    const flags = spanActionEnablement([singleRow], {
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
    expect(flags.removeRowEnabled).toBe(false);
    expect(flags.splitRowEnabled).toBe(false);
    expect(flags.removeColumnEnabled).toBe(true);
  });
});
