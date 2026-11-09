import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";

import { scaleFromWheelDelta } from "../shared/zoom.ts";
import {
  anchorAtCenter,
  scrollDeltaForPageAnchor,
  scrollToHoldAnchor,
  zoomAnchorAt,
  type ZoomAnchor,
} from "./zoomAnchor.ts";

/** Page wrapper under the client point, if the point lies inside one. */
function pageAtPoint(
  scrollEl: HTMLElement,
  clientX: number,
  clientY: number,
): { pageNumber: number; left: number; top: number } | null {
  const wrappers = scrollEl.querySelectorAll<HTMLElement>(
    "[data-page-wrapper]",
  );
  for (const wrapper of wrappers) {
    const rect = wrapper.getBoundingClientRect();
    const inside =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;
    if (!inside) {
      continue;
    }
    const pageNumber = Number(wrapper.dataset.pageWrapper);
    if (!Number.isFinite(pageNumber)) {
      return null;
    }
    return { pageNumber, left: rect.left, top: rect.top };
  }
  return null;
}

export function useDocumentZoom(
  scrollRef: RefObject<HTMLDivElement | null>,
  scale: number,
  onScaleChange: (scale: number) => void,
) {
  const prevScaleRef = useRef(scale);
  const zoomAnchorRef = useRef<ZoomAnchor | null>(null);

  const prepareCenter = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const center = anchorAtCenter(el.getBoundingClientRect());
    zoomAnchorRef.current = zoomAnchorAt(
      center.clientX,
      center.clientY,
      pageAtPoint(el, center.clientX, center.clientY),
    );
  }, [scrollRef]);

  const preparePoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = scrollRef.current;
      zoomAnchorRef.current = zoomAnchorAt(
        clientX,
        clientY,
        el ? pageAtPoint(el, clientX, clientY) : null,
      );
    },
    [scrollRef],
  );

  useLayoutEffect(() => {
    const prev = prevScaleRef.current;
    if (prev === scale) {
      return;
    }

    const el = scrollRef.current;
    const anchor = zoomAnchorRef.current;
    if (el && anchor) {
      const pageEl =
        anchor.pageNumber == null
          ? null
          : el.querySelector<HTMLElement>(
              `[data-page-wrapper="${anchor.pageNumber}"]`,
            );
      if (pageEl) {
        const pageRect = pageEl.getBoundingClientRect();
        const delta = scrollDeltaForPageAnchor(
          anchor,
          pageRect.left,
          pageRect.top,
          scale / prev,
        );
        el.scrollLeft += delta.dx;
        el.scrollTop += delta.dy;
      } else {
        scrollToHoldAnchor(el, anchor, prev, scale);
      }
      /* reset the anchor to null so it must be set again for the next zoom */
      zoomAnchorRef.current = null;
    }

    prevScaleRef.current = scale;
  }, [scale, scrollRef]);

  useEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      // Plain wheel scrolls. Ctrl+wheel, Cmd+wheel, and trackpad pinch (ctrlKey) zoom.
      if (!(event.ctrlKey || event.metaKey)) {
        return;
      }
      event.preventDefault();
      preparePoint(event.clientX, event.clientY);
      onScaleChange(scaleFromWheelDelta(scale, event.deltaY));
    };

    scrollEl.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      scrollEl.removeEventListener("wheel", onWheel);
    };
  }, [onScaleChange, preparePoint, scale, scrollRef]);

  return { prepareCenter, preparePoint };
}
