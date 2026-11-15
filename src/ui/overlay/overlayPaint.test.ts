import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "../../core/rowCategories.ts";
import type { Grid, SegmentRef } from "../../core/types.ts";
import { paintSegments, segmentIsOnSelectedRange } from "./overlayPaint.ts";

function grid(overrides: Partial<Grid> = {}): Grid {
  const rowBoundaries = overrides.rowBoundaries ?? [0, 80, 160];
  return {
    id: "g1",
    pageIndex: 0,
    colBoundaries: [0, 100, 200],
    rowBoundaries,
    rowCategories:
      overrides.rowCategories ?? defaultRowCategories(rowBoundaries.length - 1),
    removedSegments: [],
    ...overrides,
  };
}

const rangeSelection = {
  gridId: "g1",
  rowStart: 0,
  rowEnd: 0,
  columnStart: 0,
  columnEnd: 1,
};

describe("segmentIsOnSelectedRange", () => {
  it("marks the four edges of a two-column selection", () => {
    const active = paintSegments([grid()], 0, rangeSelection);
    const highlighted = active.filter((segment) => segment.selectedCellEdge);
    expect(highlighted).toHaveLength(6);
  });

  it("identifies perimeter segments via ref", () => {
    expect(
      segmentIsOnSelectedRange(
        { axis: "horizontal", rowIndex: 0, columnIndex: 1 },
        0,
        0,
        0,
        1,
      ),
    ).toBe(true);
    expect(
      segmentIsOnSelectedRange(
        { axis: "vertical", rowIndex: 0, columnIndex: 2 },
        0,
        0,
        0,
        1,
      ),
    ).toBe(true);
    expect(
      segmentIsOnSelectedRange(
        { axis: "vertical", rowIndex: 0, columnIndex: 1 },
        0,
        0,
        0,
        1,
      ),
    ).toBe(false);
  });

  it("does not draw removed interior segments", () => {
    const removed: SegmentRef = {
      axis: "vertical",
      rowIndex: 0,
      columnIndex: 1,
    };
    const active = paintSegments(
      [grid({ removedSegments: [removed] })],
      0,
      rangeSelection,
    );
    expect(
      active.some(
        (segment) =>
          segment.x1 === 100 &&
          segment.x2 === 100 &&
          segment.y1 === 0 &&
          segment.y2 === 80,
      ),
    ).toBe(false);
  });

  it("does not highlight edges when selection is on another page", () => {
    const active = paintSegments([grid()], 1, {
      gridId: "g1",
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
    });
    expect(active.every((segment) => !segment.selectedCellEdge)).toBe(true);
  });
});
