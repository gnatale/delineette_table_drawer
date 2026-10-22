import { useEffect } from "react";
import type { PDFPageProxy } from "pdfjs-dist";

import type { ViewSize } from "../../core/index.ts";
import { pageGeometryFromProxy } from "../../pdf/pageGeometry.ts";
import { viewSizeForPage } from "../../pdf/viewSpace.ts";
import { isTextEntryTarget } from "../document/panGesture.ts";
import type { EditorTool, GridSelection } from "./editorSessionTypes.ts";

type UseEditorKeyboardOptions = {
  tool: EditorTool;
  selection: GridSelection | null;
  selectedPageIndex: number | null;
  pageRotationOffsets: readonly number[];
  pages: PDFPageProxy[];
  onNudgeGrid: (dx: number, dy: number, view: ViewSize) => void;
};

function nudgeDeltaForKey(
  code: string,
  step: number,
): { dx: number; dy: number } | null {
  switch (code) {
    case "ArrowUp":
      return { dx: 0, dy: -step };
    case "ArrowDown":
      return { dx: 0, dy: step };
    case "ArrowLeft":
      return { dx: -step, dy: 0 };
    case "ArrowRight":
      return { dx: step, dy: 0 };
    default:
      return null;
  }
}

function viewSizeForGridPage(
  pages: PDFPageProxy[],
  pageIndex: number,
  rotationOffset: number,
): ViewSize | null {
  const page = pages[pageIndex];
  if (!page) {
    return null;
  }
  const geometry = pageGeometryFromProxy(page);
  const { viewWidth, viewHeight } = viewSizeForPage(geometry, rotationOffset);
  return { viewWidth, viewHeight };
}

/** Arrow-key nudge for the selected grid (Select tool). Each keydown commits one undo step. */
export function useEditorKeyboard({
  tool,
  selection,
  selectedPageIndex,
  pageRotationOffsets,
  pages,
  onNudgeGrid,
}: UseEditorKeyboardOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (tool !== "select" || !selection || selectedPageIndex == null) {
        return;
      }
      if (isTextEntryTarget(event.target)) {
        return;
      }
      const step = event.shiftKey ? 10 : 1;
      const delta = nudgeDeltaForKey(event.code, step);
      if (!delta) {
        return;
      }
      const rotationOffset = pageRotationOffsets[selectedPageIndex] ?? 0;
      const view = viewSizeForGridPage(
        pages,
        selectedPageIndex,
        rotationOffset,
      );
      if (!view) {
        return;
      }
      event.preventDefault();
      onNudgeGrid(delta.dx, delta.dy, view);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    tool,
    selection,
    selectedPageIndex,
    pageRotationOffsets,
    pages,
    onNudgeGrid,
  ]);
}
