import {
  effectiveRotate,
  normalizeQuarterTurn,
  type QuarterTurn,
} from "@delineette/pdf/rotation";
import type { EditorState } from "./types.ts";

export type RotatePagesAction = "cw" | "ccw" | "reset";

/** One page in a rotation batch.
 * `pageIndex` is the index of the page in the document;
 * `pdfRotate` is the PDF `/Rotate` angle for the page. */
export type RotatePageInput = {
  pageIndex: number;
  pdfRotate: QuarterTurn;
};

function nextOffset(
  current: QuarterTurn,
  action: RotatePagesAction,
): QuarterTurn {
  switch (action) {
    case "cw":
      return normalizeQuarterTurn(current + 90);
    case "ccw":
      return normalizeQuarterTurn(current + 270);
    case "reset":
      return 0;
  }
}

function assertPageIndexInRange(
  pageIndex: number,
  pageRotationOffsets: QuarterTurn[],
): void {
  if (
    !Number.isInteger(pageIndex) ||
    pageIndex < 0 ||
    pageIndex >= pageRotationOffsets.length
  ) {
    throw new RangeError(
      `rotatePages: pageIndex ${pageIndex} out of range for pageRotationOffsets (length ${pageRotationOffsets.length})`,
    );
  }
}

/**
 * Applies a rotation batch to selected pages. When `effectiveRotate` would change,
 * removes every grid on that page and stores the new offset; otherwise the page is
 * skipped (grids and offset unchanged). Pages not listed in `pages` are untouched.
 * Throws `RangeError` when `pageIndex` is not a valid index in `pageRotationOffsets`.
 */
export function rotatePages(
  state: EditorState,
  pages: RotatePageInput[],
  action: RotatePagesAction,
): EditorState {
  if (pages.length === 0) {
    return state;
  }

  let grids = state.grids;
  let pageRotationOffsets = state.pageRotationOffsets;
  let changed = false;

  for (const { pageIndex, pdfRotate } of pages) {
    assertPageIndexInRange(pageIndex, pageRotationOffsets);
    const currentOffset = pageRotationOffsets[pageIndex];
    const newOffset = nextOffset(currentOffset, action);
    const before = effectiveRotate(pdfRotate, currentOffset);
    const after = effectiveRotate(pdfRotate, newOffset);

    if (before === after) {
      continue;
    }

    const hadGridsOnPage = grids.some((grid) => grid.pageIndex === pageIndex);
    if (hadGridsOnPage) {
      grids = grids.filter((grid) => grid.pageIndex !== pageIndex);
    }

    if (pageRotationOffsets === state.pageRotationOffsets) {
      /* This if statement is a performance optimization to avoid copying the array
      within every iteration of the loop. */
      pageRotationOffsets = [...state.pageRotationOffsets];
    }
    pageRotationOffsets[pageIndex] = newOffset;
    changed = true;
  }

  if (!changed) {
    return state;
  }

  return {
    ...state,
    grids,
    pageRotationOffsets,
  };
}
