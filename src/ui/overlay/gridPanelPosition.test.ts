import { describe, expect, it } from "vitest";

import {
  GRID_PANEL_INSET_PX,
  clampGridPanelOffset,
  defaultGridPanelOffset,
  gridPanelDragFromPointer,
  offsetFromGridPanelDrag,
} from "./gridPanelPosition.ts";

const scrollport = { width: 600, height: 400 };
const panel = { width: 200, height: 120 };

describe("defaultGridPanelOffset", () => {
  it("places the panel at the top-right inset", () => {
    expect(defaultGridPanelOffset(scrollport, panel)).toEqual({
      x: 600 - 200 - GRID_PANEL_INSET_PX,
      y: GRID_PANEL_INSET_PX,
    });
  });

  it("pins to the left inset when the panel is wider than the scrollport", () => {
    const wide = { width: 700, height: 80 };
    expect(defaultGridPanelOffset(scrollport, wide)).toEqual({
      x: GRID_PANEL_INSET_PX,
      y: GRID_PANEL_INSET_PX,
    });
  });
});

describe("clampGridPanelOffset", () => {
  it("clamps offsets inside the scrollport", () => {
    expect(clampGridPanelOffset({ x: -10, y: 999 }, scrollport, panel)).toEqual(
      {
        x: GRID_PANEL_INSET_PX,
        y: 400 - 120 - GRID_PANEL_INSET_PX,
      },
    );
  });

  it("pins horizontal position when the panel is wider than the scrollport", () => {
    const wide = { width: 700, height: 80 };
    expect(clampGridPanelOffset({ x: 40, y: 20 }, scrollport, wide)).toEqual({
      x: GRID_PANEL_INSET_PX,
      y: 20,
    });
  });

  it("pins vertical position when the panel is taller than the scrollport", () => {
    const tall = { width: 100, height: 500 };
    expect(clampGridPanelOffset({ x: 40, y: 80 }, scrollport, tall)).toEqual({
      x: 40,
      y: GRID_PANEL_INSET_PX,
    });
  });
});

describe("grid panel drag", () => {
  it("adds pointer delta to the starting offset", () => {
    const drag = gridPanelDragFromPointer(1, 100, 80, { x: 12, y: 268 });
    expect(offsetFromGridPanelDrag(drag, 130, 110)).toEqual({ x: 42, y: 298 });
  });
});
