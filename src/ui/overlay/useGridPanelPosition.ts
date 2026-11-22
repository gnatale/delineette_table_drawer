import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";

import {
  clampGridPanelOffset,
  defaultGridPanelOffset,
  gridPanelDragFromPointer,
  offsetFromGridPanelDrag,
  type GridPanelDragSession,
  type GridPanelOffset,
  type GridPanelSize,
  type ScrollportBounds,
} from "./gridPanelPosition.ts";

type UseGridPanelPositionOptions = {
  scrollRef: RefObject<HTMLElement | null>;
  /** `null` until the user finishes a drag; then default bottom-left applies. */
  userOffset: GridPanelOffset | null;
  onUserOffset: (offset: GridPanelOffset) => void;
  measureKey: string;
};

type ScrollportRect = ScrollportBounds & { left: number; top: number };

function readScrollport(el: HTMLElement): ScrollportRect {
  const rect = el.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Tracks scrollport and panel size, computes fixed viewport coordinates, and
 * handles grip dragging with pointer capture.
 */
export function useGridPanelPosition({
  scrollRef,
  userOffset,
  onUserOffset,
  measureKey,
}: UseGridPanelPositionOptions) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<GridPanelDragSession | null>(null);
  const [scrollport, setScrollport] = useState<ScrollportRect | null>(null);
  const [panelSize, setPanelSize] = useState<GridPanelSize>({
    width: 0,
    height: 0,
  });

  useLayoutEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) {
      return;
    }

    const measureScrollport = () => {
      setScrollport(readScrollport(scrollEl));
    };
    measureScrollport();

    const observer = new ResizeObserver(measureScrollport);
    observer.observe(scrollEl);
    return () => observer.disconnect();
  }, [scrollRef, measureKey]);

  useLayoutEffect(() => {
    const panelEl = panelRef.current;
    if (!panelEl) {
      return;
    }

    const measure = () => {
      const next = {
        width: panelEl.offsetWidth,
        height: panelEl.offsetHeight,
      };
      setPanelSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      );
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(panelEl);
    return () => observer.disconnect();
  }, [panelRef, measureKey]);

  useLayoutEffect(() => {
    if (!scrollport || userOffset === null) {
      return;
    }
    const clamped = clampGridPanelOffset(userOffset, scrollport, panelSize);
    if (clamped.x !== userOffset.x || clamped.y !== userOffset.y) {
      onUserOffset(clamped);
    }
  }, [onUserOffset, panelSize, scrollport, userOffset]);

  const resolvedOffset =
    scrollport == null
      ? null
      : clampGridPanelOffset(
          userOffset ??
            defaultGridPanelOffset(
              scrollport,
              panelSize.width > 0 && panelSize.height > 0
                ? panelSize
                : { width: 1, height: 1 },
            ),
          scrollport,
          panelSize.width > 0 && panelSize.height > 0
            ? panelSize
            : { width: 1, height: 1 },
        );

  const fixedStyle =
    scrollport && resolvedOffset
      ? {
          left: scrollport.left + resolvedOffset.x,
          top: scrollport.top + resolvedOffset.y,
        }
      : { left: -9999, top: -9999 };

  const onGripPointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || !scrollport || !resolvedOffset) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      dragRef.current = gridPanelDragFromPointer(
        event.pointerId,
        event.clientX,
        event.clientY,
        resolvedOffset,
      );
      onUserOffset(resolvedOffset);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [onUserOffset, resolvedOffset, scrollport],
  );

  const onGripPointerMove = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId || !scrollport) {
        return;
      }
      event.preventDefault();
      const raw = offsetFromGridPanelDrag(drag, event.clientX, event.clientY);
      onUserOffset(clampGridPanelOffset(raw, scrollport, panelSize));
    },
    [onUserOffset, panelSize, scrollport],
  );

  const endGripDrag = useCallback((event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  return {
    panelRef,
    fixedStyle,
    onGripPointerDown,
    onGripPointerMove,
    onGripPointerUp: endGripDrag,
    onGripPointerCancel: endGripDrag,
  };
}
