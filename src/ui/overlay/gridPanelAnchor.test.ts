import { describe, expect, it } from "vitest";

import type { Grid, ViewSize } from "../../core/types.ts";
import { GRID_PANEL_GAP_PX, gridPanelAnchorStyle } from "./gridPanelAnchor.ts";

const viewSize: ViewSize = { viewWidth: 400, viewHeight: 500 };

const grid: Pick<Grid, "colBoundaries" | "rowBoundaries"> = {
  colBoundaries: [100, 300],
  rowBoundaries: [200, 450],
};

const panel = { widthPx: 180, heightPx: 32 };

describe("gridPanelAnchorStyle", () => {
  it("maps grid bounds to percentage left, width, and top", () => {
    expect(gridPanelAnchorStyle(grid, viewSize, panel)).toEqual({
      left: "25%",
      width: "calc(50% + 180px)",
      top: "40%",
      height: `calc(50% + 32px + ${GRID_PANEL_GAP_PX}px)`,
    });
  });

  it("includes zero panel size until measured", () => {
    const style = gridPanelAnchorStyle(grid, viewSize, {
      widthPx: 0,
      heightPx: 0,
    });
    expect(style.width).toBe("calc(50% + 0px)");
    expect(style.height).toBe(`calc(50% + 0px + ${GRID_PANEL_GAP_PX}px)`);
  });

  it("adds the panel width so the chip can stick inside the anchor", () => {
    expect(
      gridPanelAnchorStyle(grid, viewSize, { widthPx: 480, heightPx: 32 })
        .width,
    ).toBe("calc(50% + 480px)");
  });
});
