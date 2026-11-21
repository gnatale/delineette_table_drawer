import writeExcelFile from "write-excel-file/browser";
import type { Cell, Row, SheetData } from "write-excel-file/universal";

import type { TableDataSheet } from "../core/tableData.ts";

export class ExportTableDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExportTableDataError";
  }
}

function rowFromTableData(sheet: TableDataSheet, rowIndex: number): Row {
  const row: Row = [];
  for (let col = 0; col < sheet.columnCount; col++) {
    const cell = sheet.cells[rowIndex * sheet.columnCount + col]!;
    if (cell.kind === "covered") {
      row.push(null);
      continue;
    }
    const entry: Cell = {
      value: cell.value,
      type: String,
      ...(cell.bold ? { fontWeight: "bold" as const } : {}),
      ...(cell.columnSpan !== undefined ? { columnSpan: cell.columnSpan } : {}),
      ...(cell.rowSpan !== undefined ? { rowSpan: cell.rowSpan } : {}),
    };
    row.push(entry);
  }
  return row;
}

function sheetDataFromTableSheet(sheet: TableDataSheet): SheetData {
  const rows: Row[] = [];
  for (let row = 0; row < sheet.rowCount; row++) {
    rows.push(rowFromTableData(sheet, row));
  }
  return rows;
}

/**
 * Writes one workbook with a sheet per {@link TableDataSheet}. Cell values are
 * strings; merged regions use `columnSpan` / `rowSpan`. Header rows are bold and
 * frozen when `headerRowCount` is positive.
 */
export async function exportTableDataWorkbook(
  sheets: readonly TableDataSheet[],
): Promise<Blob> {
  if (sheets.length === 0) {
    throw new ExportTableDataError("No tables to export.");
  }

  const payload = sheets.map((sheet) => ({
    data: sheetDataFromTableSheet(sheet),
    sheet: sheet.sheetName,
    ...(sheet.headerRowCount > 0
      ? { stickyRowsCount: sheet.headerRowCount }
      : {}),
  }));

  return writeExcelFile(payload).toBlob();
}
