import { describe, expect, it } from "vitest";

import type { Grid } from "../../core/types.ts";
import { paintSegments, segmentIsOnSelectedCell } from "./overlayPaint.ts";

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

describe("segmentIsOnSelectedCell", () => {
  it("marks the four edges of an interior cell", () => {
    const rowSpan = 0;
    const columnSpan = 1;
    const { active } = paintSegments([grid()], 0, {
      gridId: "g1",
      rowSpan,
      columnSpan,
    });
    const highlighted = active.filter((segment) => segment.selectedCellEdge);
    expect(highlighted).toHaveLength(4);
  });

  it("identifies vertical and horizontal edges via ref", () => {
    expect(
      segmentIsOnSelectedCell(
        { axis: "horizontal", rowIndex: 0, columnIndex: 1 },
        0,
        1,
      ),
    ).toBe(true);
    expect(
      segmentIsOnSelectedCell(
        { axis: "vertical", rowIndex: 0, columnIndex: 2 },
        0,
        1,
      ),
    ).toBe(true);
    expect(
      segmentIsOnSelectedCell(
        { axis: "horizontal", rowIndex: 0, columnIndex: 0 },
        0,
        1,
      ),
    ).toBe(false);
  });

  it("does not highlight edges when selection is on another page", () => {
    const { active } = paintSegments([grid()], 1, {
      gridId: "g1",
      rowSpan: 0,
      columnSpan: 0,
    });
    expect(active.every((segment) => !segment.selectedCellEdge)).toBe(true);
  });
});
