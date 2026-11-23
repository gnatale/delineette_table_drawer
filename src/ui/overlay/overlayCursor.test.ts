import { describe, expect, it } from "vitest";

import type { SelectHit } from "../editor/hitTest.ts";
import { overlayCursorClass } from "./overlayCursor.ts";

const columnBoundary: SelectHit = {
  kind: "boundary",
  gridId: "g1",
  axis: "column",
  boundaryIndex: 1,
};

const rowBoundary: SelectHit = {
  kind: "boundary",
  gridId: "g1",
  axis: "row",
  boundaryIndex: 1,
};

const interior: SelectHit = {
  kind: "interior",
  gridId: "g1",
  rowSpan: 0,
  columnSpan: 0,
};

describe("overlayCursorClass", () => {
  it("uses col-resize and row-resize on boundaries; default arrow on interior hover", () => {
    expect(
      overlayCursorClass({
        tool: "select",
        pointerHit: columnBoundary,
        activeGesture: null,
      }),
    ).toBe("page-overlay--col-resize");
    expect(
      overlayCursorClass({
        tool: "select",
        pointerHit: rowBoundary,
        activeGesture: null,
      }),
    ).toBe("page-overlay--row-resize");
    expect(
      overlayCursorClass({
        tool: "select",
        pointerHit: interior,
        activeGesture: null,
      }),
    ).toBe("page-overlay--select");
  });

  it("keeps the drag cursor when an active gesture is set", () => {
    expect(
      overlayCursorClass({
        tool: "select",
        pointerHit: null,
        activeGesture: { kind: "boundary", axis: "row" },
      }),
    ).toBe("page-overlay--row-resize");
    expect(
      overlayCursorClass({
        tool: "select",
        pointerHit: columnBoundary,
        activeGesture: { kind: "move" },
      }),
    ).toBe("page-overlay--cell-move");
  });

  it("uses crosshair for create regardless of hit or gesture", () => {
    expect(
      overlayCursorClass({
        tool: "create",
        pointerHit: interior,
        activeGesture: { kind: "move" },
      }),
    ).toBe("page-overlay--create");
  });
});
