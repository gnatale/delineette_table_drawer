import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";

import { createUniformGrid } from "../core/createGrid.ts";
import { DEFAULT_GRID_STYLE } from "../core/types.ts";
import { removeSegment } from "../core/toggleSegment.ts";
import {
  COORDINATE_FIXTURES,
  fixturePath,
} from "../../scripts/coordinateFixturesSpec.ts";
import {
  exportAnnotatedPdf,
  ExportPdfError,
  parseStrokeColorHex,
} from "./exportPdf.ts";
import { effectiveRotate } from "./rotation.ts";
import { viewPointToPdf, viewSizeForPage } from "./viewSpace.ts";
import {
  loadFixturePageGeometries,
  readFixtureBytes,
} from "./test/loadFixtureDocument.ts";
import {
  pdfPointToCanvasPixel,
  renderPdfBytesPage,
  sampleLuminance,
} from "./test/renderPdfPage.ts";

const ON_STROKE_MAX_LUMINANCE = 200;
const OFF_STROKE_MIN_LUMINANCE = 230;

function twoByTwoGrid(
  pageIndex: number,
  rect: {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
  },
) {
  const view = {
    viewWidth: 612,
    viewHeight: 792,
  };
  const result = createUniformGrid(
    {
      id: "test-grid",
      pageIndex,
      rect,
      rows: 2,
      columns: 2,
    },
    view,
  );
  if (!result.ok) {
    throw new Error(`grid setup failed: ${JSON.stringify(result)}`);
  }
  return result.value;
}

describe("parseStrokeColorHex", () => {
  it("parses black", () => {
    expect(parseStrokeColorHex("#000000")).toEqual({ r: 0, g: 0, b: 0 });
  });

  it("rejects invalid colors", () => {
    expect(() => parseStrokeColorHex("#abc")).toThrow(ExportPdfError);
  });
});

describe("exportAnnotatedPdf bytes", () => {
  it("does not mutate the source ArrayBuffer", async () => {
    const relative = fixturePath("portrait-612x792-rotate0.pdf");
    const before = readFixtureBytes(relative);
    const snapshot = new Uint8Array(before);

    const pages = await loadFixturePageGeometries(relative);
    await exportAnnotatedPdf({
      sourcePdfBytes: before,
      pages,
      grids: [],
      pageRotationOffsets: pages.map(() => 0),
      style: DEFAULT_GRID_STYLE,
    });

    expect(new Uint8Array(before)).toEqual(snapshot);
  });

  it("sets exported /Rotate to effectiveRotate for each coordinate fixture", async () => {
    for (const spec of COORDINATE_FIXTURES) {
      const relative = fixturePath(spec.fileName);
      const bytes = readFixtureBytes(relative);
      const pages = await loadFixturePageGeometries(relative);
      const offsets: (0 | 90 | 180 | 270)[] = pages.map(() => 0);
      if (spec.fileName === "portrait-612x792-rotate0.pdf") {
        offsets[0] = 90;
      }

      const exported = await exportAnnotatedPdf({
        sourcePdfBytes: bytes,
        pages,
        grids: [],
        pageRotationOffsets: offsets,
        style: DEFAULT_GRID_STYLE,
      });

      const doc = await PDFDocument.load(exported);
      const page = doc.getPage(0);
      const geometry = pages[0]!;
      const expected = effectiveRotate(geometry.pdfRotate, offsets[0] ?? 0);
      expect(page.getRotation().angle).toBe(expected);
    }
  });

  it("rejects encrypted PDFs", async () => {
    const bytes = readFixtureBytes("test-fixtures/encrypted.pdf");
    const pages = await loadFixturePageGeometries(
      fixturePath("portrait-612x792-rotate0.pdf"),
    );
    await expect(
      exportAnnotatedPdf({
        sourcePdfBytes: bytes,
        pages,
        grids: [],
        pageRotationOffsets: [0],
        style: DEFAULT_GRID_STYLE,
      }),
    ).rejects.toThrow(ExportPdfError);
  });

  it("rejects page metadata count mismatch", async () => {
    const relative = "test-fixtures/multipage-blank.pdf";
    const bytes = readFixtureBytes(relative);
    const pages = await loadFixturePageGeometries(relative);
    expect(pages.length).toBeGreaterThan(1);
    await expect(
      exportAnnotatedPdf({
        sourcePdfBytes: bytes,
        pages: pages.slice(0, 1),
        grids: [],
        pageRotationOffsets: [0],
        style: DEFAULT_GRID_STYLE,
      }),
    ).rejects.toThrow(/does not match/);
  });

  it("draws only on the page that owns the grid", async () => {
    const relative = "test-fixtures/multipage-blank.pdf";
    const bytes = readFixtureBytes(relative);
    const pages = await loadFixturePageGeometries(relative);
    const view = viewSizeForPage(pages[1]!, 0);
    const gridResult = createUniformGrid(
      {
        id: "p2",
        pageIndex: 1,
        rect: { xMin: 40, xMax: 160, yMin: 40, yMax: 160 },
        rows: 2,
        columns: 2,
      },
      view,
    );
    if (!gridResult.ok) {
      throw new Error("grid");
    }

    const exported = await exportAnnotatedPdf({
      sourcePdfBytes: bytes,
      pages,
      grids: [gridResult.value],
      pageRotationOffsets: pages.map(() => 0),
      style: DEFAULT_GRID_STYLE,
    });

    const page2Render = await renderPdfBytesPage(exported, 2, 2);
    const geometry = pages[1]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 0);
    const pdfMid = viewPointToPdf(geometry, { x: 100, y: 70 }, rotation);
    const pixel = pdfPointToCanvasPixel(
      page2Render.page,
      page2Render.scale,
      pdfMid.x,
      pdfMid.y,
    );
    expect(sampleLuminance(page2Render.canvas, pixel.x, pixel.y)).toBeLessThan(
      ON_STROKE_MAX_LUMINANCE,
    );
  });
});

describe("exportAnnotatedPdf pixel probes", () => {
  const portrait0 = fixturePath("portrait-612x792-rotate0.pdf");
  const gridRect = { xMin: 200, xMax: 400, yMin: 400, yMax: 600 };

  async function exportPortraitGrid(
    offsets: readonly number[],
    grids: ReturnType<typeof twoByTwoGrid>[],
  ) {
    const bytes = readFixtureBytes(portrait0);
    const pages = await loadFixturePageGeometries(portrait0);
    return exportAnnotatedPdf({
      sourcePdfBytes: bytes,
      pages,
      grids,
      pageRotationOffsets: offsets,
      style: DEFAULT_GRID_STYLE,
    });
  }

  it("draws strokes at segment midpoints on rotate 0", async () => {
    const grid = twoByTwoGrid(0, gridRect);
    const exported = await exportPortraitGrid([0], [grid]);
    const { canvas, page, scale } = await renderPdfBytesPage(exported, 1, 2);
    const pages = await loadFixturePageGeometries(portrait0);
    const geometry = pages[0]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 0);
    const onStroke = viewPointToPdf(geometry, { x: 300, y: 450 }, rotation);
    const offStroke = viewPointToPdf(geometry, { x: 305, y: 450 }, rotation);
    const onPx = pdfPointToCanvasPixel(page, scale, onStroke.x, onStroke.y);
    const offPx = pdfPointToCanvasPixel(page, scale, offStroke.x, offStroke.y);
    expect(sampleLuminance(canvas, onPx.x, onPx.y)).toBeLessThan(
      ON_STROKE_MAX_LUMINANCE,
    );
    expect(sampleLuminance(canvas, offPx.x, offPx.y)).toBeGreaterThan(
      OFF_STROKE_MIN_LUMINANCE,
    );
  });

  it("omits removed segments", async () => {
    const grid = twoByTwoGrid(0, gridRect);
    const removed = removeSegment(grid, {
      axis: "vertical",
      columnIndex: 1,
      rowIndex: 0,
    });
    if (!removed.ok) {
      throw new Error("remove");
    }
    const exported = await exportPortraitGrid([0], [removed.value]);
    const { canvas, page, scale } = await renderPdfBytesPage(exported, 1, 2);
    const pages = await loadFixturePageGeometries(portrait0);
    const geometry = pages[0]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 0);
    const gap = viewPointToPdf(geometry, { x: 300, y: 450 }, rotation);
    const px = pdfPointToCanvasPixel(page, scale, gap.x, gap.y);
    expect(sampleLuminance(canvas, px.x, px.y)).toBeGreaterThan(
      OFF_STROKE_MIN_LUMINANCE,
    );
  });

  it("aligns strokes under pdf /Rotate 90", async () => {
    const relative = fixturePath("portrait-612x792-rotate90.pdf");
    const bytes = readFixtureBytes(relative);
    const pages = await loadFixturePageGeometries(relative);
    const view = viewSizeForPage(pages[0]!, 0);
    const rect = { xMin: 120, xMax: 320, yMin: 200, yMax: 400 };
    const gridResult = createUniformGrid(
      {
        id: "r90",
        pageIndex: 0,
        rect,
        rows: 2,
        columns: 2,
      },
      view,
    );
    if (!gridResult.ok) {
      throw new Error("grid");
    }
    const exported = await exportAnnotatedPdf({
      sourcePdfBytes: bytes,
      pages,
      grids: [gridResult.value],
      pageRotationOffsets: [0],
      style: DEFAULT_GRID_STYLE,
    });
    const { canvas, page, scale } = await renderPdfBytesPage(exported, 1, 2);
    const geometry = pages[0]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 0);
    const onStroke = viewPointToPdf(geometry, { x: 220, y: 300 }, rotation);
    const px = pdfPointToCanvasPixel(page, scale, onStroke.x, onStroke.y);
    expect(sampleLuminance(canvas, px.x, px.y)).toBeLessThan(
      ON_STROKE_MAX_LUMINANCE,
    );
  });

  it("aligns strokes with a 90° rotation offset on rotate 0 source", async () => {
    const grid = twoByTwoGrid(0, gridRect);
    const exported = await exportPortraitGrid([90], [grid]);
    const { canvas, page, scale } = await renderPdfBytesPage(exported, 1, 2);
    const pages = await loadFixturePageGeometries(portrait0);
    const geometry = pages[0]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 90);
    const onStroke = viewPointToPdf(geometry, { x: 300, y: 450 }, rotation);
    const px = pdfPointToCanvasPixel(page, scale, onStroke.x, onStroke.y);
    expect(sampleLuminance(canvas, px.x, px.y)).toBeLessThan(
      ON_STROKE_MAX_LUMINANCE,
    );
  });

  it("respects crop box clamp", async () => {
    const relative = fixturePath("letter-crop-rotate0.pdf");
    const bytes = readFixtureBytes(relative);
    const pages = await loadFixturePageGeometries(relative);
    const view = viewSizeForPage(pages[0]!, 0);
    const rect = { xMin: 80, xMax: 280, yMin: 120, yMax: 320 };
    const gridResult = createUniformGrid(
      {
        id: "crop",
        pageIndex: 0,
        rect,
        rows: 2,
        columns: 2,
      },
      view,
    );
    if (!gridResult.ok) {
      throw new Error("grid");
    }
    const exported = await exportAnnotatedPdf({
      sourcePdfBytes: bytes,
      pages,
      grids: [gridResult.value],
      pageRotationOffsets: [0],
      style: DEFAULT_GRID_STYLE,
    });
    const { canvas, page, scale } = await renderPdfBytesPage(exported, 1, 2);
    const geometry = pages[0]!;
    const rotation = effectiveRotate(geometry.pdfRotate, 0);
    const onStroke = viewPointToPdf(geometry, { x: 180, y: 220 }, rotation);
    const px = pdfPointToCanvasPixel(page, scale, onStroke.x, onStroke.y);
    expect(sampleLuminance(canvas, px.x, px.y)).toBeLessThan(
      ON_STROKE_MAX_LUMINANCE,
    );
  });
});
