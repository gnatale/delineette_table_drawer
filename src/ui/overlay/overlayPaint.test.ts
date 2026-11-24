import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "../../core/rowCategories.ts";
import type { Grid, SegmentRef } from "../../core/types.ts";
import { MOVE_HANDLE_GAP_PT } from "./moveHandle.ts";
import {
  paintSegments,
  segmentIsOnSelectedRange,
  selectionChromeForPage,
} from "./overlayPaint.ts";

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

  it("places the move handle up-left of the grid bbox", () => {
    const g = grid({
      colBoundaries: [100, 200, 300],
      rowBoundaries: [50, 130, 210],
    });
    const chrome = selectionChromeForPage(
      [g],
      0,
      { ...rangeSelection, gridId: "g1" },
      8,
      500,
      800,
    );
    expect(chrome?.moveHandle).toEqual({
      x: 100 - MOVE_HANDLE_GAP_PT - 8,
      y: 50 - MOVE_HANDLE_GAP_PT - 8,
      size: 8,
    });
  });

  it("places the header handle on the boundary under the first row by default", () => {
    const rowBoundaries = [10, 50, 90];
    const chrome = selectionChromeForPage(
      [grid({ rowBoundaries })],
      0,
      rangeSelection,
      8,
    );
    expect(chrome?.headerHandle?.y).toBe(50);
    expect(chrome?.headerHandle?.prefix).toBe(1);
  });

  it("places the header handle on the top border when H is zero", () => {
    const rowBoundaries = [10, 50, 90];
    const chrome = selectionChromeForPage(
      [
        grid({
          rowBoundaries,
          rowCategories: [["data"], ["data"]],
        }),
      ],
      0,
      rangeSelection,
      8,
    );
    expect(chrome?.headerHandle?.y).toBe(10);
    expect(chrome?.headerHandle?.prefix).toBe(0);
    expect(chrome?.headerBand).toBeNull();
  });

  it("sets headerBand to the full grid width and first row span by default", () => {
    const rowBoundaries = [10, 50, 90];
    const chrome = selectionChromeForPage(
      [grid({ rowBoundaries })],
      0,
      rangeSelection,
      8,
    );
    expect(chrome?.headerBand).toEqual({
      xMin: 0,
      yMin: 10,
      xMax: 200,
      yMax: 50,
    });
  });

  it("extends headerBand through two header rows", () => {
    const rowBoundaries = [10, 50, 90];
    const chrome = selectionChromeForPage(
      [
        grid({
          rowBoundaries,
          rowCategories: [["header"], ["header"], ["data"]],
        }),
      ],
      0,
      rangeSelection,
      8,
    );
    expect(chrome?.headerBand).toEqual({
      xMin: 0,
      yMin: 10,
      xMax: 200,
      yMax: 90,
    });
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
