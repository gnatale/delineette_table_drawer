import { createCanvas } from "@napi-rs/canvas";
import {
  getDocument,
  type PDFPageProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";

import { loadFixturePage } from "./loadFixturePage.ts";

/** Minimal canvas surface used by pixel probes (avoids DOM vs @napi-rs Canvas name clashes). */
type TestCanvas = {
  width: number;
  height: number;
  getContext(type: "2d"): {
    getImageData(sx: number, sy: number, sw: number, sh: number): ImageData;
  } | null;
};

type RenderedPage = {
  canvas: TestCanvas;
  page: PDFPageProxy;
  scale: number;
};

/** Renders one page from in-memory PDF bytes at a fixed scale (pdf.js, Node canvas). */
export async function renderPdfBytesPage(
  bytes: Uint8Array,
  pageNumber: number,
  scale: number,
): Promise<RenderedPage> {
  const doc = await getDocument({
    data: bytes,
    disableWorker: true,
  } as Parameters<typeof getDocument>[0]).promise;
  const page = await doc.getPage(pageNumber);
  const rotation = page.rotate;
  const viewport = page.getViewport({ scale, rotation });
  const width = Math.floor(viewport.width);
  const height = Math.floor(viewport.height);
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create 2D canvas context.");
  }
  // pdf.js types expect a browser canvas; @napi-rs/canvas is compatible at runtime.
  await page.render({
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
    canvas: canvas as unknown as HTMLCanvasElement,
  }).promise;
  return { canvas: canvas as unknown as TestCanvas, page, scale };
}

/** Mean RGB brightness of one pixel (0 = black, 255 = white). */
export function sampleLuminance(
  canvas: TestCanvas,
  x: number,
  y: number,
): number {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Missing 2D context.");
  }
  const px = Math.min(Math.max(0, Math.floor(x)), canvas.width - 1);
  const py = Math.min(Math.max(0, Math.floor(y)), canvas.height - 1);
  const data = ctx.getImageData(px, py, 1, 1).data;
  return (data[0]! + data[1]! + data[2]!) / 3;
}

/** Maps a PDF user-space point to canvas pixel coordinates at the given scale. */
export function pdfPointToCanvasPixel(
  page: PDFPageProxy,
  scale: number,
  pdfX: number,
  pdfY: number,
): { x: number; y: number } {
  const viewport = page.getViewport({ scale, rotation: page.rotate });
  const [x, y] = viewport.convertToViewportPoint(pdfX, pdfY);
  return { x, y };
}

export { loadFixturePage };
