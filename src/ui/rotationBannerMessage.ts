import type { EditorState } from "../core/types.ts";

/** Banner text after a rotation batch, or null when no page offset changed. */
export function rotationBannerMessage(
  before: EditorState,
  after: EditorState,
): string | null {
  let rotated = 0;
  let gridsRemoved = 0;
  const { pageRotationOffsets: offsetsBefore } = before;
  const { pageRotationOffsets: offsetsAfter } = after;

  for (let pageIndex = 0; pageIndex < offsetsBefore.length; pageIndex += 1) {
    if (offsetsBefore[pageIndex] === offsetsAfter[pageIndex]) {
      continue;
    }
    rotated += 1;
    if (before.grids.some((grid) => grid.pageIndex === pageIndex)) {
      gridsRemoved += 1;
    }
  }

  if (rotated === 0) {
    return null;
  }

  const pageWord = rotated === 1 ? "page" : "pages";
  if (gridsRemoved === 0) {
    return `Rotated ${rotated} ${pageWord}. Undo restores the previous rotation.`;
  }

  const gridPageWord = gridsRemoved === 1 ? "page" : "pages";
  return `Rotated ${rotated} ${pageWord}. Grids on ${gridsRemoved} ${gridPageWord} were removed. Undo restores them.`;
}
