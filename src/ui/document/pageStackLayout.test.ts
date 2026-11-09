import type { PDFPageProxy } from "pdfjs-dist";
import { describe, expect, it } from "vitest";

import {
  buildPageStackLayout,
  nearestPageIndexFromLayout,
  scrollTopForPage,
  visiblePageRange,
} from "./pageStackLayout.ts";
import {
  PAGE_STACK_GAP_PX,
  PAGE_STACK_PADDING_PX,
} from "./pageStackConstants.ts";

function mockPage(
  pageNumber: number,
  width: number,
  height: number,
  rotate = 0,
): PDFPageProxy {
  return {
    pageNumber,
    rotate,
    getViewport: ({ scale, rotation }: { scale: number; rotation: number }) => {
      const swap = rotation === 90 || rotation === 270;
      const w = swap ? height : width;
      const h = swap ? width : height;
      return { width: w * scale, height: h * scale };
    },
  } as PDFPageProxy;
}

describe("pageStackLayout", () => {
  it("stacks pages with padding and gap", () => {
    const pages = [mockPage(1, 100, 200), mockPage(2, 100, 200)];
    const layout = buildPageStackLayout(pages, 1, [0, 0]);
    expect(layout.entries).toHaveLength(2);
    expect(layout.entries[0]!.top).toBe(PAGE_STACK_PADDING_PX);
    expect(layout.entries[1]!.top).toBe(
      PAGE_STACK_PADDING_PX + 200 + PAGE_STACK_GAP_PX,
    );
    expect(layout.stackHeight).toBe(
      PAGE_STACK_PADDING_PX +
        200 +
        PAGE_STACK_GAP_PX +
        200 +
        PAGE_STACK_PADDING_PX,
    );
    expect(layout.contentWidth).toBe(100);
  });

  it("contentWidth is the widest page after scale", () => {
    const pages = [mockPage(1, 100, 50), mockPage(2, 140, 50)];
    const layout = buildPageStackLayout(pages, 2, [0, 0]);
    expect(layout.contentWidth).toBe(280);
  });

  it("swaps css size when effective rotation is 90°", () => {
    const page = mockPage(1, 612, 792, 0);
    const layout = buildPageStackLayout([page], 1, [90]);
    expect(layout.entries[0]!.width).toBe(792);
    expect(layout.entries[0]!.height).toBe(612);
    expect(layout.contentWidth).toBe(792);
  });

  it("visiblePageRange includes overscan", () => {
    const pages = Array.from({ length: 10 }, (_, i) =>
      mockPage(i + 1, 100, 100),
    );
    const layout = buildPageStackLayout(
      pages,
      1,
      pages.map(() => 0),
    );
    const entry5 = layout.entries[5]!;
    const scrollTop = entry5.top;
    const range = visiblePageRange(layout, scrollTop, 100, 50);
    expect(range.startIndex).toBeLessThanOrEqual(5);
    expect(range.endIndex).toBeGreaterThanOrEqual(5);
  });

  it("nearestPageIndexFromLayout picks closest top", () => {
    const pages = [mockPage(1, 100, 100), mockPage(2, 100, 100)];
    const layout = buildPageStackLayout(pages, 1, [0, 0]);
    const secondTop = layout.entries[1]!.top;
    expect(nearestPageIndexFromLayout(layout, secondTop)).toBe(1);
  });

  it("scrollTopForPage aligns page top with padding", () => {
    const pages = [mockPage(1, 100, 100)];
    const layout = buildPageStackLayout(pages, 1, [0]);
    expect(scrollTopForPage(layout, 0)).toBe(0);
  });
});
