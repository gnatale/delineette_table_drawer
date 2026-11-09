import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { Grid, ViewSize } from "../../core/types.ts";
import {
  gridPanelAnchorStyle,
  type GridPanelSizePx,
} from "./gridPanelAnchor.ts";

/**
 * Measures the panel and returns anchor layout for sticky positioning inside
 * the document scrollport.
 */
export function useGridPanelAnchor(
  grid: Grid,
  viewSize: ViewSize,
  measureKey: string,
) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelSize, setPanelSize] = useState<GridPanelSizePx>({
    widthPx: 0,
    heightPx: 0,
  });

  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) {
      return;
    }

    const measure = () => {
      const next = { widthPx: el.offsetWidth, heightPx: el.offsetHeight };
      setPanelSize((prev) =>
        prev.widthPx === next.widthPx && prev.heightPx === next.heightPx
          ? prev
          : next,
      );
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureKey, grid.id]);

  const anchorStyle = useMemo(
    () => gridPanelAnchorStyle(grid, viewSize, panelSize),
    [grid, viewSize, panelSize],
  );

  return { panelRef, anchorStyle };
}
