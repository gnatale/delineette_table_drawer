import type { PDFPageProxy } from "pdfjs-dist";
import { describe, expect, it } from "vitest";

import {
  floorViewportCssSize,
  pageViewportCssSize,
} from "./viewportCssSize.ts";

describe("viewportCssSize", () => {
  it("floors viewport dimensions", () => {
    expect(floorViewportCssSize({ width: 100.9, height: 200.1 })).toEqual({
      width: 100,
      height: 200,
    });
  });

  it("pageViewportCssSize uses getViewport then floors", () => {
    const page = {
      getViewport: () => ({ width: 50.7, height: 80.2 }),
    } as PDFPageProxy;
    expect(pageViewportCssSize(page, 2, 90)).toEqual({
      width: 50,
      height: 80,
    });
  });
});
