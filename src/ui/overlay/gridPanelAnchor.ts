import type { Grid, ViewSize } from "../../core/types.ts";

/** Gap between the grid bottom edge and the panel at rest (matches former margin-top). */
export const GRID_PANEL_GAP_PX = 6;

export type GridPanelAnchorStyle = {
  left: string;
  width: string;
  top: string;
  height: string;
};

export type GridPanelSizePx = {
  widthPx: number;
  heightPx: number;
};

/**
 * Absolute box for the sticky grid panel. Spans the grid in view space.
 * Height adds the panel and {@link GRID_PANEL_GAP_PX} so the panel rests
 * under the grid. Width adds the panel so a content-sized chip can stick
 * to the scrollport's left edge until the grid has scrolled fully out;
 * without that slack the chip is as wide as the anchor and cannot move.
 */
export function gridPanelAnchorStyle(
  grid: Pick<Grid, "colBoundaries" | "rowBoundaries">,
  viewSize: ViewSize,
  panel: GridPanelSizePx,
): GridPanelAnchorStyle {
  const left = grid.colBoundaries[0]!;
  const right = grid.colBoundaries[grid.colBoundaries.length - 1]!;
  const top = grid.rowBoundaries[0]!;
  const bottom = grid.rowBoundaries[grid.rowBoundaries.length - 1]!;

  const gridWidthPercent = ((right - left) / viewSize.viewWidth) * 100;
  const gridHeightPercent = ((bottom - top) / viewSize.viewHeight) * 100;

  return {
    left: `${(left / viewSize.viewWidth) * 100}%`,
    width: `calc(${gridWidthPercent}% + ${panel.widthPx}px)`,
    top: `${(top / viewSize.viewHeight) * 100}%`,
    height: `calc(${gridHeightPercent}% + ${panel.heightPx}px + ${GRID_PANEL_GAP_PX}px)`,
  };
}
