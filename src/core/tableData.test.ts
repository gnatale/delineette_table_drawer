import { describe, expect, it } from "vitest";

import { mergeCells, singleCellRangeFromSpan } from "./mergeCells.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import {
  buildTableDataSheets,
  centerInCellRect,
  joinTextRunsInCell,
  tableSheetName,
} from "./tableData.ts";
import type { Grid, TextRun } from "./types.ts";

function run(
  text: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): TextRun {
  return { text, xMin, xMax, yMin, yMax };
}

function twoByTwoGrid(
  id: string,
  pageIndex: number,
  removed: Grid["removedSegments"] = [],
): Grid {
  return {
    id,
    pageIndex,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    rowCategories: defaultRowCategories(2),
    removedSegments: removed,
  };
}

describe("tableSheetName", () => {
  it("pads page and table indexes", () => {
    expect(tableSheetName(0, 1)).toBe("p001-t01");
    expect(tableSheetName(2, 12)).toBe("p003-t12");
  });
});

describe("centerInCellRect", () => {
  const grid = twoByTwoGrid("g", 0);

  it("assigns a point on a shared column edge to the right cell only", () => {
    const left = singleCellRangeFromSpan(0, 0);
    const right = singleCellRangeFromSpan(0, 1);
    const point = { x: 50, y: 20 };
    expect(
      centerInCellRect(
        point,
        { xMin: 0, xMax: 50, yMin: 0, yMax: 40 },
        left,
        grid,
      ),
    ).toBe(false);
    expect(
      centerInCellRect(
        point,
        { xMin: 50, xMax: 100, yMin: 0, yMax: 40 },
        right,
        grid,
      ),
    ).toBe(true);
  });

  it("includes the outer right and bottom edges", () => {
    const bottomRight = {
      rowStart: 1,
      rowEnd: 1,
      columnStart: 1,
      columnEnd: 1,
    };
    expect(
      centerInCellRect(
        { x: 100, y: 80 },
        { xMin: 50, xMax: 100, yMin: 40, yMax: 80 },
        bottomRight,
        grid,
      ),
    ).toBe(true);
  });
});

describe("joinTextRunsInCell", () => {
  it("joins same-line runs with a space and stacks lines with newline", () => {
    const text = joinTextRunsInCell([
      run("Bottom", 0, 40, 30, 40),
      run("Top", 0, 40, 0, 10),
      run("Right", 50, 90, 0, 10),
    ]);
    expect(text).toBe("Top Right\nBottom");
  });

  it("ignores whitespace-only runs", () => {
    expect(joinTextRunsInCell([run("  ", 0, 10, 0, 10)])).toBe("");
  });
});

describe("buildTableDataSheets", () => {
  it("orders sheets by page, then top, then left", () => {
    const grids: Grid[] = [
      { ...twoByTwoGrid("b", 0), rowBoundaries: [50, 90, 130] },
      { ...twoByTwoGrid("a", 0), rowBoundaries: [0, 40, 80] },
      twoByTwoGrid("c", 1),
    ];
    const sheets = buildTableDataSheets({
      grids,
      pageCount: 10,
      runsByPage: new Map(),
    });
    expect(sheets.map((s) => s.gridId)).toEqual(["a", "b", "c"]);
    expect(sheets[0]!.sheetName).toBe("p001-t01");
    expect(sheets[1]!.sheetName).toBe("p001-t02");
    expect(sheets[2]!.sheetName).toBe("p002-t01");
  });

  it("skips grids on missing pages", () => {
    const sheets = buildTableDataSheets({
      grids: [twoByTwoGrid("x", 5)],
      pageCount: 3,
      runsByPage: new Map(),
    });
    expect(sheets).toEqual([]);
  });

  it("fills cells from runs and marks header rows bold", () => {
    const grid = twoByTwoGrid("g", 0);
    const runs = [
      run("H1", 5, 40, 5, 35),
      run("H2", 55, 95, 5, 35),
      run("D", 5, 40, 45, 75),
    ];
    const sheets = buildTableDataSheets({
      grids: [grid],
      pageCount: 1,
      runsByPage: new Map([[0, runs]]),
    });
    expect(sheets).toHaveLength(1);
    const sheet = sheets[0]!;
    expect(sheet.headerRowCount).toBe(1);
    expect(sheet.cells[0]).toMatchObject({
      kind: "origin",
      value: "H1",
      bold: true,
    });
    expect(sheet.cells[1]).toMatchObject({
      kind: "origin",
      value: "H2",
      bold: true,
    });
    expect(sheet.cells[2]).toMatchObject({ kind: "origin", value: "D" });
    expect(sheet.cells[2]).not.toHaveProperty("bold");
  });

  it("applies merge spans on the origin cell", () => {
    const grid = mergeCells(twoByTwoGrid("g", 0), {
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 1,
    });
    expect(grid.ok).toBe(true);
    if (!grid.ok) return;

    const runs = [run("Merged", 10, 90, 5, 35)];
    const sheets = buildTableDataSheets({
      grids: [grid.value],
      pageCount: 1,
      runsByPage: new Map([[0, runs]]),
    });
    const cells = sheets[0]!.cells;
    expect(cells[0]).toMatchObject({
      kind: "origin",
      value: "Merged",
      columnSpan: 2,
    });
    expect(cells[1]).toEqual({ kind: "covered" });
  });
});
