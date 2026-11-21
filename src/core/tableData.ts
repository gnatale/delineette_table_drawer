import { headerPrefixLength } from "./rowCategories.ts";
import { mergedGroupAt, type CellRange } from "./mergeCells.ts";
import type { Grid, Rect, TextRun } from "./types.ts";

/** One exportable cell: origin holds text and merge spans; others are `covered`. */
export type TableDataCell =
  | { kind: "covered" }
  | {
      kind: "origin";
      value: string;
      columnSpan?: number;
      rowSpan?: number;
      bold?: boolean;
    };

export type TableDataSheet = {
  sheetName: string;
  gridId: string;
  pageIndex: number;
  headerRowCount: number;
  rowCount: number;
  columnCount: number;
  /** flat Row-major matrix, length `rowCount * columnCount`. */
  cells: TableDataCell[];
};

export type BuildTableDataSheetsInput = {
  grids: readonly Grid[];
  /** Pages in the open document; grids at or above this index are skipped. */
  pageCount: number;
  /** Text runs in view space, keyed by `pageIndex`. */
  runsByPage: ReadonlyMap<number, readonly TextRun[]>;
};

function gridSortKey(grid: Grid): [number, number, number] {
  return [
    grid.pageIndex,
    grid.rowBoundaries[0] ?? 0,
    grid.colBoundaries[0] ?? 0,
  ];
}

/** Sort key for sheet order: page, then top edge, then left edge, then grid id. */
function compareGrids(a: Grid, b: Grid): number {
  const ka = gridSortKey(a);
  const kb = gridSortKey(b);
  for (let i = 0; i < 3; i++) {
    if (ka[i]! !== kb[i]!) {
      return ka[i]! - kb[i]!;
    }
  }
  return a.id.localeCompare(b.id);
}

/** `one-based page and table index on that page. Example: `p003-t02`*/
export function tableSheetName(
  pageIndex: number,
  tableIndexOnPage: number,
): string {
  const page = String(pageIndex + 1).padStart(3, "0");
  const table = String(tableIndexOnPage).padStart(2, "0");
  return `p${page}-t${table}`;
}

function spanCount(grid: Grid): { rows: number; columns: number } {
  return {
    rows: Math.max(0, grid.rowBoundaries.length - 1),
    columns: Math.max(0, grid.colBoundaries.length - 1),
  };
}

function rectForCellRange(grid: Grid, range: CellRange): Rect {
  return {
    xMin: grid.colBoundaries[range.columnStart]!,
    xMax: grid.colBoundaries[range.columnEnd + 1]!,
    yMin: grid.rowBoundaries[range.rowStart]!,
    yMax: grid.rowBoundaries[range.rowEnd + 1]!,
  };
}

function runCenter(run: TextRun): { x: number; y: number } {
  return {
    x: (run.xMin + run.xMax) / 2,
    y: (run.yMin + run.yMax) / 2,
  };
}

/**
 * Center-in-rectangle test. Interior column/row edges are half-open; the grid's
 * outer right and bottom edges are inclusive so each run is assigned once.
 */
export function centerInCellRect(
  point: { x: number; y: number },
  rect: Rect,
  range: CellRange,
  grid: Grid,
): boolean {
  const { rows, columns } = spanCount(grid);
  const onRightEdge = range.columnEnd >= columns - 1;
  const onBottomEdge = range.rowEnd >= rows - 1;

  if (point.x < rect.xMin) {
    return false;
  }
  if (onRightEdge ? point.x > rect.xMax : point.x >= rect.xMax) {
    return false;
  }
  if (point.y < rect.yMin) {
    return false;
  }
  if (onBottomEdge ? point.y > rect.yMax : point.y >= rect.yMax) {
    return false;
  }
  return true;
}

function trimRunText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function lineJoinThreshold(runs: TextRun[]): number {
  if (runs.length === 0) {
    return 4;
  }
  let sum = 0;
  for (const run of runs) {
    sum += Math.max(1, run.yMax - run.yMin);
  }
  return Math.max(2, (sum / runs.length) * 0.4);
}

/** Orders runs into lines (space within a line, newline between lines). */
export function joinTextRunsInCell(runs: readonly TextRun[]): string {
  const nonEmpty = runs
    .map((run) => ({ run, text: trimRunText(run.text) }))
    .filter((entry) => entry.text.length > 0);
  if (nonEmpty.length === 0) {
    return "";
  }

  const sorted = [...nonEmpty].sort((a, b) => {
    const ca = runCenter(a.run);
    const cb = runCenter(b.run);
    if (ca.y !== cb.y) {
      return ca.y - cb.y;
    }
    return a.run.xMin - b.run.xMin;
  });

  const threshold = lineJoinThreshold(sorted.map((entry) => entry.run));
  const lines: string[] = [];
  let currentLine: typeof sorted = [];
  let currentCy = runCenter(sorted[0]!.run).y;

  const flush = () => {
    if (currentLine.length === 0) {
      return;
    }
    const lineText = currentLine
      .sort((a, b) => a.run.xMin - b.run.xMin)
      .map((entry) => entry.text)
      .join(" ");
    lines.push(lineText);
    currentLine = [];
  };

  for (const entry of sorted) {
    const cy = runCenter(entry.run).y;
    if (currentLine.length > 0 && Math.abs(cy - currentCy) > threshold) {
      flush();
      currentCy = cy;
    } else if (currentLine.length === 0) {
      currentCy = cy;
    }
    currentLine.push(entry);
  }
  flush();

  return lines.join("\n");
}

function runsInRange(
  grid: Grid,
  range: CellRange,
  runs: readonly TextRun[],
): TextRun[] {
  const rect = rectForCellRange(grid, range);
  const matched: TextRun[] = [];
  for (const run of runs) {
    if (!trimRunText(run.text)) {
      continue;
    }
    const center = runCenter(run);
    if (centerInCellRect(center, rect, range, grid)) {
      matched.push(run);
    }
  }
  return matched;
}

function buildSheetForGrid(
  grid: Grid,
  runs: readonly TextRun[],
  tableIndexOnPage: number,
): TableDataSheet | null {
  const { rows, columns } = spanCount(grid);
  if (rows === 0 || columns === 0) {
    return null;
  }

  const headerRows = headerPrefixLength(grid.rowCategories);
  const cells: TableDataCell[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const group = mergedGroupAt(grid, row, col);
      if (group !== null) {
        if (group.rowStart !== row || group.columnStart !== col) {
          cells.push({ kind: "covered" });
          continue;
        }
        const colSpan = group.columnEnd - group.columnStart + 1;
        const rowSpan = group.rowEnd - group.rowStart + 1;
        const text = joinTextRunsInCell(runsInRange(grid, group, runs));
        const bold = row < headerRows;
        cells.push({
          kind: "origin",
          value: text,
          ...(colSpan > 1 ? { columnSpan: colSpan } : {}),
          ...(rowSpan > 1 ? { rowSpan: rowSpan } : {}),
          ...(bold ? { bold: true } : {}),
        });
        continue;
      }

      const single: CellRange = {
        rowStart: row,
        rowEnd: row,
        columnStart: col,
        columnEnd: col,
      };
      const text = joinTextRunsInCell(runsInRange(grid, single, runs));
      const bold = row < headerRows;
      cells.push({
        kind: "origin",
        value: text,
        ...(bold ? { bold: true } : {}),
      });
    }
  }

  return {
    sheetName: tableSheetName(grid.pageIndex, tableIndexOnPage),
    gridId: grid.id,
    pageIndex: grid.pageIndex,
    headerRowCount: headerRows,
    rowCount: rows,
    columnCount: columns,
    cells,
  };
}

/**
 * Builds one sheet description per grid that falls inside `pageCount`, in
 * stable page / vertical / horizontal order. Pages with no grids contribute
 * nothing.
 */
export function buildTableDataSheets(
  input: BuildTableDataSheetsInput,
): TableDataSheet[] {
  const eligible = input.grids
    .filter((grid) => grid.pageIndex >= 0 && grid.pageIndex < input.pageCount)
    .sort(compareGrids);

  const tableIndexByPage = new Map<number, number>();
  const sheets: TableDataSheet[] = [];

  for (const grid of eligible) {
    const next = (tableIndexByPage.get(grid.pageIndex) ?? 0) + 1;
    tableIndexByPage.set(grid.pageIndex, next);
    const runs = input.runsByPage.get(grid.pageIndex) ?? [];
    const sheet = buildSheetForGrid(grid, runs, next);
    if (sheet) {
      sheets.push(sheet);
    }
  }

  return sheets;
}
