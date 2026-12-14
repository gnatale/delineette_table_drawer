import { validateGrid } from "../core/validations.ts";
import {
  DEFAULT_GRID_STYLE,
  type EditorState,
  type Grid,
  type GridStyle,
  type ViewSize,
} from "../core/types.ts";
import type { QuarterTurn } from "@delineette/pdf/rotation";
import type { ParsedProjectFile } from "./projectJson.ts";

const HEX_COLOR = /^#([0-9a-fA-F]{6})$/;

function styleIsExportSafe(style: GridStyle): boolean {
  return (
    HEX_COLOR.test(style.strokeColor) &&
    Number.isFinite(style.strokeWidth) &&
    style.strokeWidth > 0
  );
}

/**
 * Fits parsed project JSON onto an opened PDF: normalizes rotation offsets,
 * validates or drops grids, and collects user-visible warnings.
 */
export function reconcileProject(
  parsed: ParsedProjectFile,
  pageCount: number,
  viewSizes: ViewSize[],
): { editorState: EditorState; warnings: string[] } {
  const warnings: string[] = [];

  let pageRotationOffsets: QuarterTurn[] = [...parsed.pageRotationOffsets];
  /* Saves from this app always write one offset per page. Pad or trim when
   * `pageRotationOffsets` was omitted or the JSON was edited
   * outside the app. */
  if (pageRotationOffsets.length < pageCount) {
    while (pageRotationOffsets.length < pageCount) {
      pageRotationOffsets.push(0);
    }
    warnings.push(
      "Project had fewer rotation offsets than pages; missing entries were set to 0°.",
    );
  } else if (pageRotationOffsets.length > pageCount) {
    pageRotationOffsets = pageRotationOffsets.slice(0, pageCount);
    warnings.push("Project had extra rotation offsets; extras were ignored.");
  }

  let style = parsed.style;
  if (!styleIsExportSafe(style)) {
    style = DEFAULT_GRID_STYLE;
    warnings.push(
      "Project line style was invalid; the default style was applied.",
    );
  }

  const keptGrids: Grid[] = [];
  for (const grid of parsed.grids) {
    if (grid.pageIndex >= pageCount) {
      keptGrids.push(grid);
      warnings.push(
        `Grid ${JSON.stringify(grid.id)} is on page ${grid.pageIndex + 1}, which is not in this PDF; it was kept but will not display or export.`,
      );
      continue;
    }
    const view = viewSizes[grid.pageIndex];
    if (!view) {
      continue;
    }
    const validation = validateGrid(grid, view);
    if (!validation.ok) {
      warnings.push(
        `Grid ${JSON.stringify(grid.id)} on page ${grid.pageIndex + 1} was skipped because its boundaries are invalid for that page.`,
      );
      continue;
    }
    keptGrids.push(grid);
  }

  return {
    editorState: {
      grids: keptGrids,
      pageRotationOffsets,
      style,
    },
    warnings,
  };
}
