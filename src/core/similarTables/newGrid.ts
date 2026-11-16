import type { SegmentRef } from "../types.ts";
import { removedSegmentsForFoldedRows } from "./copiedRemovals.ts";
import { foldedRowsFromRange, type FoldedTableRow } from "./foldedRows.ts";
import type { PageRow } from "./pageRows.ts";
import {
  rowBoundariesForFoldedRows,
  type SpanTooShort,
} from "./newRowBoundaries.ts";
import type { TableRange } from "./tableRanges.ts";

export type SimilarTableGrid = {
  colBoundaries: number[];
  rowBoundaries: number[];
  rowCategories: string[][];
  removedSegments: SegmentRef[];
};

export type NewGridFromRangeResult =
  { ok: true; value: SimilarTableGrid } | ({ ok: false } & SpanTooShort);

export type NewGridFromRangeInput = {
  range: TableRange;
  pageRows: readonly PageRow[];
  sourceColBoundaries: readonly number[];
  sourceRowCategories: readonly (readonly string[])[];
  sourceRemovedSegments: readonly SegmentRef[];
  viewHeight: number;
};

/**
 * Builds a similar-table grid draft from one range: folds parts into rows,
 * copies column x from the source, and copies categories and removed segments.
 * Returns span_too_short when horizontal boundaries cannot fit every row gap.
 */
export function newGridFromRange(
  input: NewGridFromRangeInput,
): NewGridFromRangeResult {
  const folded = foldedRowsFromRange(
    input.range,
    input.pageRows,
    input.sourceRowCategories,
  );
  const boundaryResult = rowBoundariesForFoldedRows(folded, input.viewHeight);
  if (!boundaryResult.ok) {
    return boundaryResult;
  }

  const rowCategories = folded.map((row) => [...row.rowCategories]);
  const removedSegments = removedSegmentsForFoldedRows(
    folded,
    input.sourceRemovedSegments,
  );

  return {
    ok: true,
    value: {
      colBoundaries: [...input.sourceColBoundaries],
      rowBoundaries: boundaryResult.boundaries,
      rowCategories,
      removedSegments,
    },
  };
}

export type { FoldedTableRow };
