import { ROW_CATEGORY_DATA } from "../rowCategories.ts";
import type { PageRow } from "./pageRows.ts";
import type { TableRange } from "./tableRanges.ts";

/** One table row on a candidate grid: the page rows folded from a range part,
 * their vertical text extent, the matched source row if any, and categories. */
export type FoldedTableRow = {
  pageRowIndices: readonly number[];
  sourceRowIndex: number | null;
  textTop: number;
  textBottom: number;
  rowCategories: string[];
};

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function textExtentsForPageRows(
  pageRows: readonly PageRow[],
  indices: readonly number[],
): { textTop: number; textBottom: number } {
  let textTop = Number.POSITIVE_INFINITY;
  let textBottom = Number.NEGATIVE_INFINITY;
  for (const i of indices) {
    const row = pageRows[i]!;
    textTop = Math.min(textTop, row.yMin);
    textBottom = Math.max(textBottom, row.yMax);
  }
  return { textTop, textBottom };
}

/**
 * Turns one table range into one folded table row per part: recognized spans
 * become rows with copied source categories; unmatched page rows become data
 * rows with no source. Throws when `parts` is empty, a page-row index is out of
 * range, or a source row index is out of range.
 */
export function foldedRowsFromRange(
  range: TableRange,
  pageRows: readonly PageRow[],
  sourceRowCategories: readonly (readonly string[])[],
): FoldedTableRow[] {
  if (range.parts.length === 0) {
    throw new RangeError("range must have at least one part");
  }

  const result: FoldedTableRow[] = [];

  for (const part of range.parts) {
    if (part.kind === "recognized") {
      const { span } = part;
      assertNonNegativeInteger("tableRowIndex", span.tableRowIndex);
      if (span.tableRowIndex >= sourceRowCategories.length) {
        throw new RangeError(
          "tableRowIndex out of range for source categories",
        );
      }
      if (span.start < 0 || span.start + span.length > pageRows.length) {
        throw new RangeError("span lies outside page row range");
      }
      if (!Number.isInteger(span.length) || span.length < 1) {
        throw new RangeError("span length must be a positive integer");
      }

      const pageRowIndices: number[] = [];
      for (let j = 0; j < span.length; j++) {
        pageRowIndices.push(span.start + j);
      }
      const { textTop, textBottom } = textExtentsForPageRows(
        pageRows,
        pageRowIndices,
      );
      const source = sourceRowCategories[span.tableRowIndex]!;
      result.push({
        pageRowIndices,
        sourceRowIndex: span.tableRowIndex,
        textTop,
        textBottom,
        rowCategories: [...source],
      });
      continue;
    }

    const pageRowIndex = part.pageRowIndex;
    assertNonNegativeInteger("pageRowIndex", pageRowIndex);
    if (pageRowIndex >= pageRows.length) {
      throw new RangeError("pageRowIndex out of range");
    }
    const { textTop, textBottom } = textExtentsForPageRows(pageRows, [
      pageRowIndex,
    ]);
    result.push({
      pageRowIndices: [pageRowIndex],
      sourceRowIndex: null,
      textTop,
      textBottom,
      rowCategories: [ROW_CATEGORY_DATA],
    });
  }

  return result;
}
