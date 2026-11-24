import { describe, expect, it } from "vitest";

import type { SelectHit } from "../editor/hitTest.ts";
import type { SelectionChrome } from "./overlayPaint.ts";
import {
  HEADER_HANDLE_LABEL,
  handleHoverLabel,
  MOVE_HANDLE_LABEL,
} from "./handleHoverLabel.ts";

const chrome: SelectionChrome = {
  xMin: 0,
  yMin: 0,
  xMax: 200,
  yMax: 160,
  cellRect: { xMin: 0, yMin: 0, xMax: 100, yMax: 80 },
  moveHandle: { x: 0, y: 0, size: 8 },
  columnTicks: [],
  rowTicks: [],
  headerHandle: {
    y: 40,
    xMin: 0,
    xMax: 16,
    thickness: 8,
    prefix: 1,
  },
  headerBand: { xMin: 0, yMin: 0, xMax: 200, yMax: 40 },
};

const moveHit: SelectHit = { kind: "move-handle", gridId: "g1" };
const headerHit: SelectHit = { kind: "header-handle", gridId: "g1" };

function labelFor(
  pointerHit: SelectHit | null,
  overrides: Partial<Parameters<typeof handleHoverLabel>[0]> = {},
) {
  return handleHoverLabel({
    pointerHit,
    selectionChrome: chrome,
    viewWidth: 200,
    viewHeight: 400,
    gestureActive: false,
    ...overrides,
  });
}

describe("handleHoverLabel", () => {
  it("anchors the move grip label at the grip's bottom-right", () => {
    expect(labelFor(moveHit)).toEqual({
      kind: "move-handle",
      text: MOVE_HANDLE_LABEL,
      leftPercent: 4,
      topPercent: 2,
    });
  });

  it("anchors the header bar label at the bar's bottom-right", () => {
    expect(labelFor(headerHit)).toEqual({
      kind: "header-handle",
      text: HEADER_HANDLE_LABEL,
      leftPercent: 8,
      topPercent: 11,
    });
  });

  it("stays hidden for other hits, during a drag, and without a painted grip", () => {
    const boundary: SelectHit = {
      kind: "boundary",
      gridId: "g1",
      axis: "row",
      boundaryIndex: 1,
    };
    expect(labelFor(boundary)).toBeNull();
    expect(labelFor(null)).toBeNull();
    expect(labelFor(moveHit, { gestureActive: true })).toBeNull();
    expect(
      labelFor(headerHit, {
        selectionChrome: { ...chrome, headerHandle: null },
      }),
    ).toBeNull();
    expect(labelFor(moveHit, { viewWidth: 0 })).toBeNull();
  });
});
