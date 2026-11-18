import { headerPrefixLength } from "../rowCategories.ts";
import { rectsOverlapPositive } from "../rects.ts";
import type { Grid, Rect, TextRun } from "../types.ts";
import { newGridFromRange, type SimilarTableGrid } from "./newGrid.ts";
import { pageRowsFromRuns } from "./pageRows.ts";
import { exemplarsFromPageRows, recognizeSourceRows } from "./recognition.ts";
import { encodePageRow, medianCharacterWidth } from "./rowVectors.ts";
import { tableRangesFromSpans } from "./tableRanges.ts";

export type ApplySimilarTablesPage = {
  pageIndex: number;
  viewWidth: number;
  viewHeight: number;
  runs: readonly TextRun[];
};

export type ApplySimilarTablesInput = {
  source: Grid;
  pages: readonly ApplySimilarTablesPage[];
  existingGrids: readonly Grid[];
  allocateId: () => string;
};

function gridBoundingBox(grid: Grid): Rect {
  const cols = grid.colBoundaries;
  const rows = grid.rowBoundaries;
  if (cols.length < 2 || rows.length < 2) {
    throw new RangeError(
      "grid must have at least two column and row boundaries",
    );
  }
  return {
    xMin: cols[0]!,
    xMax: cols[cols.length - 1]!,
    yMin: rows[0]!,
    yMax: rows[rows.length - 1]!,
  };
}

/**
 * Locates the page payload for `source.pageIndex`. The source `Grid` has no text
 * runs or view size; bin width and exemplars need that page’s `runs` and
 * `viewWidth`. Throws when the list omits the source (cannot compute the search)
 * or includes two entries for the same index (ambiguous which runs to use).
 */
function resolveSourcePage(
  pages: readonly ApplySimilarTablesPage[],
  sourcePageIndex: number,
): ApplySimilarTablesPage {
  let found: ApplySimilarTablesPage | null = null;
  for (const page of pages) {
    if (page.pageIndex !== sourcePageIndex) {
      continue;
    }
    if (found !== null) {
      throw new RangeError("duplicate pageIndex in pages");
    }
    found = page;
  }
  if (found === null) {
    throw new RangeError("source page missing from pages");
  }
  return found;
}

function pageVectors(
  pageRows: ReturnType<typeof pageRowsFromRuns>,
  binWidth: number,
  viewWidth: number,
): number[][] {
  return pageRows.map((row) => encodePageRow(row.runs, binWidth, viewWidth));
}

/**
 * Finds similar tables on same-view-width pages and returns new grids for
 * non-overlapping candidates. Uses a caller-supplied id allocator after overlap
 * rejection. Returns an empty array when the source page has no usable bin
 * width; throws when pages omit the source page or repeat a pageIndex.
 */
export function applySimilarTables(input: ApplySimilarTablesInput): Grid[] {
  const sourcePage = resolveSourcePage(input.pages, input.source.pageIndex);
  const binWidth = medianCharacterWidth(sourcePage.runs);
  if (binWidth === null) {
    return [];
  }

  const sourceViewWidth = sourcePage.viewWidth;
  const H = headerPrefixLength(input.source.rowCategories);

  const sourcePageRows = pageRowsFromRuns(sourcePage.runs, sourceViewWidth);
  const sourceVectors = pageVectors(sourcePageRows, binWidth, sourceViewWidth);
  const exemplars = exemplarsFromPageRows(
    sourcePageRows,
    sourceVectors,
    input.source.rowBoundaries,
  );

  const accepted: Grid[] = [];
  const sortedPages = [...input.pages].sort(
    (a, b) => a.pageIndex - b.pageIndex,
  );

  for (const page of sortedPages) {
    if (page.viewWidth !== sourceViewWidth) {
      continue;
    }

    const pageRows = pageRowsFromRuns(page.runs, page.viewWidth);
    const vectors = pageVectors(pageRows, binWidth, page.viewWidth);
    const spans = recognizeSourceRows(exemplars, vectors, H);
    const ranges = tableRangesFromSpans(spans, pageRows.length, H);

    const existingOnPage = input.existingGrids.filter(
      (g) => g.pageIndex === page.pageIndex,
    );
    const acceptedOnPage: Grid[] = [];

    const candidates: { draft: SimilarTableGrid; yMin: number }[] = [];
    for (const range of ranges) {
      const built = newGridFromRange({
        range,
        pageRows,
        sourceColBoundaries: input.source.colBoundaries,
        sourceRowCategories: input.source.rowCategories,
        sourceRemovedSegments: input.source.removedSegments,
        viewHeight: page.viewHeight,
      });
      if (!built.ok) {
        continue;
      }
      candidates.push({
        draft: built.value,
        yMin: built.value.rowBoundaries[0]!,
      });
    }
    candidates.sort((a, b) => a.yMin - b.yMin);

    for (const { draft } of candidates) {
      const candidateBox: Rect = {
        xMin: draft.colBoundaries[0]!,
        xMax: draft.colBoundaries[draft.colBoundaries.length - 1]!,
        yMin: draft.rowBoundaries[0]!,
        yMax: draft.rowBoundaries[draft.rowBoundaries.length - 1]!,
      };

      const blocked =
        existingOnPage.some((g) =>
          rectsOverlapPositive(candidateBox, gridBoundingBox(g)),
        ) ||
        acceptedOnPage.some((g) =>
          rectsOverlapPositive(candidateBox, gridBoundingBox(g)),
        );

      if (blocked) {
        continue;
      }

      const grid: Grid = {
        id: input.allocateId(),
        pageIndex: page.pageIndex,
        colBoundaries: draft.colBoundaries,
        rowBoundaries: draft.rowBoundaries,
        rowCategories: draft.rowCategories,
        removedSegments: draft.removedSegments,
      };
      acceptedOnPage.push(grid);
      accepted.push(grid);
    }
  }

  return accepted;
}
