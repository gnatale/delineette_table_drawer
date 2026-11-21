import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import type { TableDataSheet } from "../core/tableData.ts";
import { exportTableDataWorkbook } from "./exportTableData.ts";

function sampleSheet(): TableDataSheet {
  return {
    sheetName: "p001-t01",
    gridId: "g1",
    pageIndex: 0,
    headerRowCount: 1,
    rowCount: 2,
    columnCount: 2,
    cells: [
      { kind: "origin", value: "Head", bold: true },
      { kind: "origin", value: "Head2", bold: true },
      { kind: "origin", value: "Data" },
      { kind: "origin", value: "" },
    ],
  };
}

function readZipText(files: Record<string, Uint8Array>, path: string): string {
  const bytes = files[path] ?? files[`/${path}`];
  if (!bytes) {
    throw new Error(`zip missing ${path}`);
  }
  return strFromU8(bytes);
}

async function blobToZip(blob: Blob): Promise<Record<string, Uint8Array>> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  return unzipSync(buffer);
}

describe("exportTableDataWorkbook", () => {
  it("writes shared strings and sheet name into the xlsx zip", async () => {
    const blob = await exportTableDataWorkbook([sampleSheet()]);
    const files = await blobToZip(blob);

    const workbook = readZipText(files, "xl/workbook.xml");
    expect(workbook).toContain('name="p001-t01"');

    const shared = readZipText(files, "xl/sharedStrings.xml");
    expect(shared).toContain("Head");
    expect(shared).toContain("Data");

    const sheet = readZipText(files, "xl/worksheets/sheet1.xml");
    expect(sheet).toMatch(/<c[^>]*\bt="s"[^>]*>/);
  });

  it("rejects an empty sheet list", async () => {
    await expect(exportTableDataWorkbook([])).rejects.toThrow(
      "No tables to export.",
    );
  });

  it("writes row and column spans for merged cells", async () => {
    const sheet: TableDataSheet = {
      sheetName: "p001-t01",
      gridId: "g1",
      pageIndex: 0,
      headerRowCount: 0,
      rowCount: 1,
      columnCount: 2,
      cells: [
        {
          kind: "origin",
          value: "Wide",
          columnSpan: 2,
        },
        { kind: "covered" },
      ],
    };
    const blob = await exportTableDataWorkbook([sheet]);
    const files = await blobToZip(blob);
    const worksheet = readZipText(files, "xl/worksheets/sheet1.xml");
    expect(worksheet).toMatch(/<mergeCell ref="A1:B1"/);
  });
});
