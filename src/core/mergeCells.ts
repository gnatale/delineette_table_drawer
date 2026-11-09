import { segmentRefsEqual } from "./validations.ts";
import type { Grid, SegmentRef } from "./types.ts";

/** Inclusive span indexes for a rectangular cell selection. */
export type CellRange = {
  rowStart: number;
  rowEnd: number;
  columnStart: number;
  columnEnd: number;
};

/** Builds a 1×1 `CellRange` from one cell's row/column span indexes. */
export function singleCellRangeFromSpan(
  rowSpan: number,
  columnSpan: number,
): CellRange {
  return {
    rowStart: rowSpan,
    rowEnd: rowSpan,
    columnStart: columnSpan,
    columnEnd: columnSpan,
  };
}

/** True when both ranges name the same inclusive span rectangle. */
export function cellRangesEqual(a: CellRange, b: CellRange): boolean {
  return (
    a.rowStart === b.rowStart &&
    a.rowEnd === b.rowEnd &&
    a.columnStart === b.columnStart &&
    a.columnEnd === b.columnEnd
  );
}

/** Stable key for one cell span, used by flood-fill sets. */
function spanKey(row: number, column: number): string {
  return `${row}:${column}`;
}

/** True when `ref` is already listed in `grid.removedSegments`. */
function isRemovedIn(grid: Grid, ref: SegmentRef): boolean {
  return grid.removedSegments.some((entry) => segmentRefsEqual(entry, ref));
}

/** Interior segments whose absence merges every cell in `range`. */
export function interiorSegmentRefs(range: CellRange): SegmentRef[] {
  const refs: SegmentRef[] = [];
  for (let row = range.rowStart; row <= range.rowEnd; row++) {
    for (
      let columnIndex = range.columnStart + 1;
      columnIndex <= range.columnEnd;
      columnIndex++
    ) {
      refs.push({ axis: "vertical", rowIndex: row, columnIndex });
    }
  }
  for (
    let rowIndex = range.rowStart + 1;
    rowIndex <= range.rowEnd;
    rowIndex++
  ) {
    for (let column = range.columnStart; column <= range.columnEnd; column++) {
      refs.push({ axis: "horizontal", rowIndex, columnIndex: column });
    }
  }
  return refs;
}

/** Highest valid row span index (`rowBoundaries.length - 2`). */
function maxRowSpan(grid: Grid): number {
  return grid.rowBoundaries.length - 2;
}

/** Highest valid column span index (`colBoundaries.length - 2`). */
function maxColumnSpan(grid: Grid): number {
  return grid.colBoundaries.length - 2;
}

export type CellRangeValidationFailure =
  | { reason: "invalid_row_span" }
  | { reason: "invalid_column_span" }
  | { reason: "inverted_range" };

/** Fails when the range is inverted or any index is outside the grid spans. */
function validateCellRange(
  grid: Grid,
  range: CellRange,
): { ok: true } | ({ ok: false } & CellRangeValidationFailure) {
  if (range.rowStart > range.rowEnd || range.columnStart > range.columnEnd) {
    return { ok: false, reason: "inverted_range" };
  }
  const maxRow = maxRowSpan(grid);
  const maxCol = maxColumnSpan(grid);
  if (maxRow < 0 || maxCol < 0) {
    return { ok: false, reason: "invalid_row_span" };
  }
  if (
    range.rowStart < 0 ||
    range.rowEnd > maxRow ||
    range.columnStart < 0 ||
    range.columnEnd > maxCol
  ) {
    return { ok: false, reason: "invalid_row_span" };
  }
  return { ok: true };
}

/** True when the range covers exactly one row span and one column span. */
function isSingleCell(range: CellRange): boolean {
  return (
    range.rowStart === range.rowEnd && range.columnStart === range.columnEnd
  );
}

/** Appends refs that are not already removed. Returns the same grid when nothing is added. */
function addRemovedRefs(
  grid: Grid,
  refs: SegmentRef[],
): { grid: Grid; added: number } {
  let added = 0;
  const nextRemoved = [...grid.removedSegments];
  for (const ref of refs) {
    if (!nextRemoved.some((entry) => segmentRefsEqual(entry, ref))) {
      nextRemoved.push(ref);
      added++;
    }
  }
  if (added === 0) {
    return { grid, added: 0 };
  }
  return { grid: { ...grid, removedSegments: nextRemoved }, added };
}

/** Orthogonal neighbors joined to this span by a removed interior segment. */
function neighborsIfMerged(
  grid: Grid,
  row: number,
  column: number,
): { row: number; column: number }[] {
  const neighbors: { row: number; column: number }[] = [];
  const maxRow = maxRowSpan(grid);
  const maxCol = maxColumnSpan(grid);
  if (column < maxCol) {
    const ref: SegmentRef = {
      axis: "vertical",
      rowIndex: row,
      columnIndex: column + 1,
    };
    if (isRemovedIn(grid, ref)) {
      neighbors.push({ row, column: column + 1 });
    }
  }
  if (column > 0) {
    const ref: SegmentRef = {
      axis: "vertical",
      rowIndex: row,
      columnIndex: column,
    };
    if (isRemovedIn(grid, ref)) {
      neighbors.push({ row, column: column - 1 });
    }
  }
  if (row < maxRow) {
    const ref: SegmentRef = {
      axis: "horizontal",
      rowIndex: row + 1,
      columnIndex: column,
    };
    if (isRemovedIn(grid, ref)) {
      neighbors.push({ row: row + 1, column });
    }
  }
  if (row > 0) {
    const ref: SegmentRef = {
      axis: "horizontal",
      rowIndex: row,
      columnIndex: column,
    };
    if (isRemovedIn(grid, ref)) {
      neighbors.push({ row: row - 1, column });
    }
  }
  return neighbors;
}

/** Every span reachable from the start by crossing removed interior segments. */
function floodFillSpans(
  grid: Grid,
  startRow: number,
  startColumn: number,
): Set<string> {
  const visited = new Set<string>();
  const queue: { row: number; column: number }[] = [
    { row: startRow, column: startColumn },
  ];
  while (queue.length > 0) {
    const { row, column } = queue.pop()!;
    const key = spanKey(row, column);
    if (visited.has(key)) {
      continue;
    }
    visited.add(key);
    for (const neighbor of neighborsIfMerged(grid, row, column)) {
      const nKey = spanKey(neighbor.row, neighbor.column);
      if (!visited.has(nKey)) {
        queue.push(neighbor);
      }
    }
  }
  return visited;
}

/** True when `visited` is exactly the cells of `range` and all interior segments are removed. */
function spansFormSolidRectangle(
  grid: Grid,
  range: CellRange,
  visited: Set<string>,
): boolean {
  const expected = new Set<string>();
  for (let row = range.rowStart; row <= range.rowEnd; row++) {
    for (let column = range.columnStart; column <= range.columnEnd; column++) {
      expected.add(spanKey(row, column));
    }
  }
  if (visited.size !== expected.size) {
    return false;
  }
  for (const key of expected) {
    if (!visited.has(key)) {
      return false;
    }
  }
  const interior = interiorSegmentRefs(range);
  for (const ref of interior) {
    if (!isRemovedIn(grid, ref)) {
      return false;
    }
  }
  return true;
}

/** Inclusive bounding rectangle of visited span keys, or null when the set is empty. */
function boundingRangeFromVisited(visited: Set<string>): CellRange | null {
  if (visited.size === 0) {
    return null;
  }
  let rowStart = Number.POSITIVE_INFINITY;
  let rowEnd = Number.NEGATIVE_INFINITY;
  let columnStart = Number.POSITIVE_INFINITY;
  let columnEnd = Number.NEGATIVE_INFINITY;
  for (const key of visited) {
    const [row, column] = key.split(":").map(Number);
    rowStart = Math.min(rowStart, row);
    rowEnd = Math.max(rowEnd, row);
    columnStart = Math.min(columnStart, column);
    columnEnd = Math.max(columnEnd, column);
  }
  return { rowStart, rowEnd, columnStart, columnEnd };
}

/**
 * Flood-fills from a span across removed interior segments. Returns the
 * bounding rectangle when the component is one solid merged rectangle; a
 * single span when nothing is merged; null for non-rectangular components.
 */
export function mergedGroupAt(
  grid: Grid,
  rowSpan: number,
  columnSpan: number,
): CellRange | null {
  const bounds = validateCellRange(
    grid,
    singleCellRangeFromSpan(rowSpan, columnSpan),
  );
  if (!bounds.ok) {
    return null;
  }
  const visited = floodFillSpans(grid, rowSpan, columnSpan);
  if (visited.size === 1) {
    return singleCellRangeFromSpan(rowSpan, columnSpan);
  }
  const range = boundingRangeFromVisited(visited);
  if (!range) {
    return null;
  }
  if (!spansFormSolidRectangle(grid, range, visited)) {
    return null;
  }
  return range;
}

export type MergeCellsFailure =
  | CellRangeValidationFailure
  | { reason: "single_cell" }
  | { reason: "not_a_rectangle" }
  | { reason: "no_change" };

export type MergeCellsResult =
  | { ok: true; value: Grid; range: CellRange }
  | ({ ok: false } & MergeCellsFailure);

/** Removes interior segments inside `range` when the result is one rectangle. */
export function mergeCells(grid: Grid, range: CellRange): MergeCellsResult {
  const valid = validateCellRange(grid, range);
  if (!valid.ok) {
    return valid;
  }
  if (isSingleCell(range)) {
    return { ok: false, reason: "single_cell" };
  }
  const toAdd = interiorSegmentRefs(range);
  const { grid: withAdded, added } = addRemovedRefs(grid, toAdd);
  if (added === 0) {
    return { ok: false, reason: "no_change" };
  }
  const visited = floodFillSpans(withAdded, range.rowStart, range.columnStart);
  const resultRange = boundingRangeFromVisited(visited);
  if (
    !resultRange ||
    !spansFormSolidRectangle(withAdded, resultRange, visited)
  ) {
    return { ok: false, reason: "not_a_rectangle" };
  }
  return { ok: true, value: withAdded, range: resultRange };
}

export type UnmergeCellsFailure =
  | CellRangeValidationFailure
  | { reason: "not_merged" }
  | { reason: "single_cell" };

export type UnmergeCellsResult =
  { ok: true; value: Grid } | ({ ok: false } & UnmergeCellsFailure);

/** Restores interior segments for a merged rectangular group. */
export function unmergeCells(grid: Grid, range: CellRange): UnmergeCellsResult {
  const valid = validateCellRange(grid, range);
  if (!valid.ok) {
    return valid;
  }
  if (isSingleCell(range)) {
    return { ok: false, reason: "single_cell" };
  }
  const group = mergedGroupAt(grid, range.rowStart, range.columnStart);
  if (!group || !cellRangesEqual(group, range)) {
    return { ok: false, reason: "not_merged" };
  }
  const interior = interiorSegmentRefs(range);
  const nextRemoved = grid.removedSegments.filter(
    (ref) => !interior.some((entry) => segmentRefsEqual(ref, entry)),
  );
  if (nextRemoved.length === grid.removedSegments.length) {
    return { ok: false, reason: "not_merged" };
  }
  return {
    ok: true,
    value: { ...grid, removedSegments: nextRemoved },
  };
}

/** Whether merge would change the grid (used to enable panel actions). */
export function canMergeCells(grid: Grid, range: CellRange): boolean {
  return mergeCells(grid, range).ok;
}

/** Whether unmerge would change the grid. */
export function canUnmergeCells(grid: Grid, range: CellRange): boolean {
  return unmergeCells(grid, range).ok;
}
