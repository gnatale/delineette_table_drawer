import type { Grid } from "./types.ts";

export const ROW_CATEGORY_HEADER = "header" as const;
export const ROW_CATEGORY_DATA = "data" as const;

export type RowCategoryLabel =
  typeof ROW_CATEGORY_HEADER | typeof ROW_CATEGORY_DATA;

/** Default categories for a new grid: first row header (`H = 1`), rest data. */
export function defaultRowCategories(rowCount: number): string[][] {
  const categories: string[][] = [];
  for (let r = 0; r < rowCount; r++) {
    categories.push([r === 0 ? ROW_CATEGORY_HEADER : ROW_CATEGORY_DATA]);
  }
  return categories;
}

/** Counts leading rows labeled `["header"]`; stops at the first other row. */
export function headerPrefixLength(rowCategories: string[][]): number {
  let h = 0;
  for (const row of rowCategories) {
    if (row.length === 1 && row[0] === ROW_CATEGORY_HEADER) {
      h++;
      continue;
    }
    break;
  }
  return h;
}

function isHeaderRow(row: string[]): boolean {
  return row.length === 1 && row[0] === ROW_CATEGORY_HEADER;
}

function isDataRow(row: string[]): boolean {
  return row.length === 1 && row[0] === ROW_CATEGORY_DATA;
}

export type RowCategoriesValidationFailure =
  | { reason: "length_mismatch" }
  | { reason: "invalid_label"; index: number }
  | { reason: "header_after_data"; index: number };

export type RowCategoriesValidationResult =
  { ok: true } | ({ ok: false } & RowCategoriesValidationFailure);

/** True when length matches row count and header rows form a prefix of `["header"]`. */
export function validateRowCategories(
  rowCategories: string[][],
  rowCount: number,
): RowCategoriesValidationResult {
  if (rowCategories.length !== rowCount) {
    return { ok: false, reason: "length_mismatch" };
  }
  let sawData = false;
  for (let i = 0; i < rowCategories.length; i++) {
    const row = rowCategories[i]!;
    if (!isHeaderRow(row) && !isDataRow(row)) {
      return { ok: false, reason: "invalid_label", index: i };
    }
    if (isDataRow(row)) {
      sawData = true;
    } else if (sawData) {
      return { ok: false, reason: "header_after_data", index: i };
    }
  }
  return { ok: true };
}

/** After splitting row span `spanIndex`, categories for the new row at `spanIndex + 1`. */
export function rowCategoriesAfterRowSplit(
  gridRowCategories: string[][],
  spanIndex: number,
): string[][] {
  const h = headerPrefixLength(gridRowCategories);
  const result = [...gridRowCategories];
  if (spanIndex < h) {
    result.splice(spanIndex + 1, 0, [ROW_CATEGORY_HEADER]);
  } else {
    result.splice(spanIndex + 1, 0, [ROW_CATEGORY_DATA]);
  }
  return result;
}

/** After removing row span `spanIndex`, categories with that row dropped. */
export function rowCategoriesAfterRowRemove(
  gridRowCategories: string[][],
  spanIndex: number,
): string[][] {
  return gridRowCategories.filter((_, i) => i !== spanIndex);
}

/** Builds row categories with `headerLength` leading header rows and the rest data. */
export function rowCategoriesForHeaderPrefix(
  rowCount: number,
  headerLength: number,
): string[][] {
  const categories: string[][] = [];
  for (let r = 0; r < rowCount; r++) {
    categories.push([
      r < headerLength ? ROW_CATEGORY_HEADER : ROW_CATEGORY_DATA,
    ]);
  }
  return categories;
}

/**
 * Sets the header prefix to `headerLength` rows (`H`). Returns the same grid
 * when the prefix length is unchanged. Throws when `headerLength` is outside
 * `0 .. row count`.
 */
export function gridWithHeaderPrefix(grid: Grid, headerLength: number): Grid {
  const rowCount = grid.rowBoundaries.length - 1;
  if (headerLength < 0 || headerLength > rowCount) {
    throw new RangeError(
      `headerLength must be between 0 and ${rowCount} (inclusive)`,
    );
  }
  if (headerPrefixLength(grid.rowCategories) === headerLength) {
    return grid;
  }
  return {
    ...grid,
    rowCategories: rowCategoriesForHeaderPrefix(rowCount, headerLength),
  };
}
