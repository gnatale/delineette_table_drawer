import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

import {
  REPEATED_TABLE_FIXTURE,
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
  type TableFixtureSpec,
} from "./tableFixtureSpec.ts";

const outDir = path.join(process.cwd(), "test-fixtures/tables");

async function buildTablePdf(
  spec: TableFixtureSpec,
  pageCount: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const page = doc.addPage([spec.mediaWidth, spec.mediaHeight]);
    page.setRotation(degrees(spec.rotate));
    for (const word of spec.words) {
      page.drawText(word.text, {
        x: word.x,
        y: word.y,
        size: spec.fontSize,
        font,
        color: rgb(0, 0, 0),
      });
    }
  }
  return doc.save();
}

mkdirSync(outDir, { recursive: true });

const simpleBytes = await buildTablePdf(SIMPLE_TABLE_FIXTURE, 1);
writeFileSync(
  path.join(process.cwd(), tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName)),
  simpleBytes,
);
console.log(`Wrote ${tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName)}`);

const repeatedBytes = await buildTablePdf(REPEATED_TABLE_FIXTURE, 2);
writeFileSync(
  path.join(process.cwd(), tableFixturePath(REPEATED_TABLE_FIXTURE.fileName)),
  repeatedBytes,
);
console.log(`Wrote ${tableFixturePath(REPEATED_TABLE_FIXTURE.fileName)}`);
