import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

import { SIMPLE_TABLE_FIXTURE, tableFixturePath } from "./tableFixtureSpec.ts";

const outDir = path.join(process.cwd(), "test-fixtures/tables");

async function buildSimpleTable(): Promise<Uint8Array> {
  const spec = SIMPLE_TABLE_FIXTURE;
  const doc = await PDFDocument.create();
  const page = doc.addPage([spec.mediaWidth, spec.mediaHeight]);
  page.setRotation(degrees(spec.rotate));

  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const word of spec.words) {
    page.drawText(word.text, {
      x: word.x,
      y: word.y,
      size: spec.fontSize,
      font,
      color: rgb(0, 0, 0),
    });
  }

  return doc.save();
}

mkdirSync(outDir, { recursive: true });

const bytes = await buildSimpleTable();
const target = path.join(
  process.cwd(),
  tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName),
);
writeFileSync(target, bytes);
console.log(`Wrote ${target}`);
