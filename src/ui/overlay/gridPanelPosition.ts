/** Margin between the floating panel and the document scrollport edges. */
export const GRID_PANEL_INSET_PX = 12;

export type GridPanelOffset = { x: number; y: number };
export type GridPanelSize = { width: number; height: number };
export type ScrollportBounds = { width: number; height: number };

/** Bottom-left inset inside the scrollport, before the panel is measured. */
export function defaultGridPanelOffset(
  scrollport: ScrollportBounds,
  panel: GridPanelSize,
  inset = GRID_PANEL_INSET_PX,
): GridPanelOffset {
  return {
    x: inset,
    y: Math.max(inset, scrollport.height - panel.height - inset),
  };
}

/** Keeps the panel inside the scrollport; pins to the inset when the panel is larger. */
export function clampGridPanelOffset(
  offset: GridPanelOffset,
  scrollport: ScrollportBounds,
  panel: GridPanelSize,
  inset = GRID_PANEL_INSET_PX,
): GridPanelOffset {
  let x = offset.x;
  let y = offset.y;

  if (panel.width + 2 * inset > scrollport.width) {
    x = inset;
  } else {
    const maxX = scrollport.width - panel.width - inset;
    x = Math.min(Math.max(inset, x), maxX);
  }

  if (panel.height + 2 * inset > scrollport.height) {
    y = inset;
  } else {
    const maxY = scrollport.height - panel.height - inset;
    y = Math.min(Math.max(inset, y), maxY);
  }

  return { x, y };
}

export type GridPanelDragSession = {
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
};

export function gridPanelDragFromPointer(
  pointerId: number,
  clientX: number,
  clientY: number,
  offset: GridPanelOffset,
): GridPanelDragSession {
  return {
    pointerId,
    startX: clientX,
    startY: clientY,
    offsetX: offset.x,
    offsetY: offset.y,
  };
}

export function offsetFromGridPanelDrag(
  drag: GridPanelDragSession,
  clientX: number,
  clientY: number,
): GridPanelOffset {
  return {
    x: drag.offsetX + (clientX - drag.startX),
    y: drag.offsetY + (clientY - drag.startY),
  };
}
