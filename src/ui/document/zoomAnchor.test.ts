import { describe, expect, it } from "vitest";

import {
  scrollDeltaForPageAnchor,
  zoomAnchorAt,
  type ZoomAnchor,
} from "./zoomAnchor.ts";

function anchorOnPage(
  clientX: number,
  clientY: number,
  pageLeft: number,
  pageTop: number,
): ZoomAnchor {
  return zoomAnchorAt(clientX, clientY, {
    pageNumber: 1,
    left: pageLeft,
    top: pageTop,
  });
}

describe("scrollDeltaForPageAnchor", () => {
  it("returns no scroll when the page point is already under the anchor", () => {
    const anchor = anchorOnPage(150, 80, 100, 40);
    expect(scrollDeltaForPageAnchor(anchor, 100, 40, 1)).toEqual({
      dx: 0,
      dy: 0,
    });
  });

  it("scrolls so the scaled page point stays under the anchor", () => {
    const anchor = anchorOnPage(400, 300, 100, 50);
    expect(scrollDeltaForPageAnchor(anchor, 0, 16, 2)).toEqual({
      dx: 200,
      dy: 216,
    });
  });

  it("records offsets from the page top-left", () => {
    expect(zoomAnchorAt(30, 40, null)).toEqual({
      clientX: 30,
      clientY: 40,
      pageNumber: null,
      pageX: 0,
      pageY: 0,
    });
    expect(
      zoomAnchorAt(30, 40, { pageNumber: 2, left: 10, top: 5 }),
    ).toMatchObject({ pageNumber: 2, pageX: 20, pageY: 35 });
  });
});
