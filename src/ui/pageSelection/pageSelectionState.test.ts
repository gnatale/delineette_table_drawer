import { describe, expect, it } from "vitest";

import {
  applyPageSelectionClick,
  emptyPageSelection,
  selectedPageIndices,
} from "./pageSelectionState.ts";

describe("pageSelectionState", () => {
  it("plain click selects one page", () => {
    const next = applyPageSelectionClick(emptyPageSelection(5), 5, {
      pageIndex: 2,
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
    });
    expect(selectedPageIndices(next)).toEqual([2]);
    expect(next.anchorIndex).toBe(2);
  });

  it("shift click selects range from anchor", () => {
    let state = applyPageSelectionClick(emptyPageSelection(5), 5, {
      pageIndex: 1,
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
    });
    state = applyPageSelectionClick(state, 5, {
      pageIndex: 3,
      shiftKey: true,
      metaKey: false,
      ctrlKey: false,
    });
    expect(selectedPageIndices(state)).toEqual([1, 2, 3]);
  });

  it("ctrl click toggles membership", () => {
    let state = emptyPageSelection(5);
    state = applyPageSelectionClick(state, 5, {
      pageIndex: 2,
      shiftKey: false,
      metaKey: false,
      ctrlKey: true,
    });
    expect(selectedPageIndices(state)).toEqual([0, 2]);
    state = applyPageSelectionClick(state, 5, {
      pageIndex: 0,
      shiftKey: false,
      metaKey: false,
      ctrlKey: true,
    });
    expect(selectedPageIndices(state)).toEqual([2]);
  });
});
