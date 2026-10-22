import {
  degrees,
  LineCapStyle,
  LineJoinStyle,
  lineTo,
  moveTo,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  setLineCap,
  setLineJoin,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
} from "pdf-lib";

import { drawableSegments } from "../core/segments.ts";
import type { Grid, GridStyle } from "../core/types.ts";
import { effectiveRotate, type QuarterTurn } from "./rotation.ts";
import { viewPointToPdf, type PageGeometry } from "./viewSpace.ts";

export class ExportPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExportPdfError";
  }
}

export type ExportAnnotatedPdfInput = {
  sourcePdfBytes: ArrayBuffer | Uint8Array;
  pages: PageGeometry[];
  grids: Grid[];
  pageRotationOffsets: readonly number[];
  style: GridStyle;
};

/** Parses `#RRGGBB` into 0–1 RGB components for PDF stroking color. */
export function parseStrokeColorHex(hex: string): {
  r: number;
  g: number;
  b: number;
} {
  const match = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!match) {
    throw new ExportPdfError(
      `Invalid stroke color: expected #RRGGBB, got ${JSON.stringify(hex)}`,
    );
  }
  const raw = match[1]!;
  const r = Number.parseInt(raw.slice(0, 2), 16) / 255;
  const g = Number.parseInt(raw.slice(2, 4), 16) / 255;
  const b = Number.parseInt(raw.slice(4, 6), 16) / 255;
  return { r, g, b };
}

function copySourceBytes(source: ArrayBuffer | Uint8Array): Uint8Array {
  if (source instanceof Uint8Array) {
    return new Uint8Array(source);
  }
  return new Uint8Array(source.slice(0));
}

function appendPageGridStrokes(
  page: ReturnType<PDFDocument["getPage"]>,
  geometry: PageGeometry,
  gridsOnPage: Grid[],
  style: GridStyle,
  rotation: QuarterTurn,
): void {
  const segments = gridsOnPage.flatMap((grid) => drawableSegments(grid));
  if (segments.length === 0) {
    return;
  }

  const { r, g, b } = parseStrokeColorHex(style.strokeColor);
  const operators = [
    pushGraphicsState(),
    setLineCap(LineCapStyle.Butt),
    setLineJoin(LineJoinStyle.Miter),
    setLineWidth(style.strokeWidth),
    setStrokingRgbColor(r, g, b),
  ];

  for (const segment of segments) {
    const start = viewPointToPdf(
      geometry,
      { x: segment.x1, y: segment.y1 },
      rotation,
    );
    const end = viewPointToPdf(
      geometry,
      { x: segment.x2, y: segment.y2 },
      rotation,
    );
    operators.push(moveTo(start.x, start.y), lineTo(end.x, end.y), stroke());
  }

  operators.push(popGraphicsState());
  page.pushOperators(...operators);
}

/**
 * Loads a copy of the source PDF, sets each page’s `/Rotate` to `effectiveRotate`,
 * and appends grid segment strokes to the content stream. Does not mutate the
 * input byte buffer.
 */
export async function exportAnnotatedPdf(
  input: ExportAnnotatedPdfInput,
): Promise<Uint8Array> {
  const { pages, grids, pageRotationOffsets, style } = input;
  const loadBytes = copySourceBytes(input.sourcePdfBytes);

  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(loadBytes, { ignoreEncryption: false });
  } catch {
    throw new ExportPdfError("Could not load this PDF for export.");
  }

  if (pdfDoc.isEncrypted) {
    throw new ExportPdfError("Password-protected PDFs cannot be exported.");
  }

  const pageCount = pdfDoc.getPageCount();
  if (pages.length !== pageCount) {
    throw new ExportPdfError(
      `Page metadata count (${pages.length}) does not match the PDF (${pageCount}).`,
    );
  }

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    const geometry = pages[pageIndex]!;
    const offset = pageRotationOffsets[pageIndex] ?? 0;
    const rotation = effectiveRotate(geometry.pdfRotate, offset);
    const page = pdfDoc.getPage(pageIndex);
    page.setRotation(degrees(rotation));

    const gridsOnPage = grids.filter((grid) => grid.pageIndex === pageIndex);
    appendPageGridStrokes(page, geometry, gridsOnPage, style, rotation);
  }

  return pdfDoc.save();
}
