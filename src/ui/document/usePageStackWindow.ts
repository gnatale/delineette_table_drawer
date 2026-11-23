import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import type { PDFPageProxy } from "pdfjs-dist";
import type { RefObject } from "react";

import {
  buildPageStackLayout,
  nearestPageIndexFromLayout,
  visiblePageRange,
  type PageStackLayout,
  type VisibleRange,
} from "./pageStackLayout.ts";

type PageStackWindowState = {
  layout: PageStackLayout;
  visible: VisibleRange;
  nearestPageIndex: number;
};

/**
 * Drives page virtualization for {@link DocumentView}: the scroll area keeps the
 * full document height via {@link buildPageStackLayout}, while only indices in
 * `visible` should get a canvas and overlay. Off-window pages stay out of the
 * DOM so pdf.js renders are cancelled on unmount; grid data and page proxies
 * remain loaded for the whole document.
 *
 * Subscribes to scroll and resize on `scrollRef` and recomputes
 * {@link visiblePageRange} with overscan (~one viewport, at least 400px) so
 * quick scrolls do not flash empty space. Pure layout math lives in
 * `pageStackLayout.ts`; this hook wires that to React state.
 */
export function usePageStackWindow(
  scrollRef: RefObject<HTMLDivElement | null>,
  pages: PDFPageProxy[],
  scale: number,
  pageRotationOffsets: readonly number[],
): PageStackWindowState {
  const layout = useMemo(
    () => buildPageStackLayout(pages, scale, pageRotationOffsets),
    [pages, scale, pageRotationOffsets],
  );

  const [visible, setVisible] = useState<VisibleRange>(() => ({
    startIndex: 0,
    endIndex: Math.max(0, pages.length - 1),
  }));
  const [nearestPageIndex, setNearestPageIndex] = useState(0);

  const recompute = useCallback(() => {
    const el = scrollRef.current;
    if (!el || pages.length === 0) {
      setVisible({ startIndex: 0, endIndex: -1 });
      setNearestPageIndex(0);
      return;
    }
    const overscan = Math.max(el.clientHeight, 400);
    setVisible(
      visiblePageRange(layout, el.scrollTop, el.clientHeight, overscan),
    );
    setNearestPageIndex(nearestPageIndexFromLayout(layout, el.scrollTop));
  }, [layout, pages.length, scrollRef]);

  useLayoutEffect(() => {
    recompute();
  }, [recompute]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const onScroll = () => recompute();
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(() => recompute());
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [recompute, scrollRef]);

  return { layout, visible, nearestPageIndex };
}
