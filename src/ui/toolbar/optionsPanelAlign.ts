export type OptionsPanelAlign = "left" | "right";

export type OptionsPanelAlignInput = {
  anchorLeft: number;
  anchorWidth: number;
  panelWidth: number;
  viewportWidth: number;
  /** Minimum gap from the viewport edge when flipping. */
  viewportPadding?: number;
};

/**
 * Chooses whether the panel aligns to the anchor's left or right edge so it
 * stays inside the viewport when the toolbar wraps.
 */
export function optionsPanelAlign({
  anchorLeft,
  anchorWidth,
  panelWidth,
  viewportWidth,
  viewportPadding = 8,
}: OptionsPanelAlignInput): OptionsPanelAlign {
  const leftAlignedRight = anchorLeft + panelWidth;
  if (leftAlignedRight <= viewportWidth - viewportPadding) {
    return "left";
  }
  const rightAlignedLeft = anchorLeft + anchorWidth - panelWidth;
  if (rightAlignedLeft >= viewportPadding) {
    return "right";
  }
  return "left";
}
