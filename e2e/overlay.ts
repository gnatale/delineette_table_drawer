import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Locator, Page } from "@playwright/test";

/** Selects Create grid and optionally sets uniform-fallback options (visible only in that tool). */
async function openToolbarOptions(page: Page): Promise<void> {
  const toggle = page.getByRole("button", { name: "Options" });
  const panel = page.getByRole("dialog", { name: "Options" });
  if (await panel.isVisible()) {
    return;
  }
  await toggle.click();
  await panel.waitFor({ state: "visible" });
}

export async function armCreateGridTool(
  page: Page,
  options: {
    suggestFromText?: boolean;
    rows?: string;
    columns?: string;
  } = {},
): Promise<void> {
  await page.getByRole("radio", { name: "Create" }).click();
  const needsOptionsPanel =
    options.suggestFromText !== undefined ||
    options.rows !== undefined ||
    options.columns !== undefined;
  if (needsOptionsPanel) {
    await openToolbarOptions(page);
  }
  if (options.suggestFromText === false) {
    await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  } else if (options.suggestFromText === true) {
    await page.getByRole("checkbox", { name: "Suggest from text" }).check();
  }
  if (options.rows !== undefined) {
    await page.getByRole("spinbutton", { name: "Rows" }).fill(options.rows);
  }
  if (options.columns !== undefined) {
    await page
      .getByRole("spinbutton", { name: "Columns" })
      .fill(options.columns);
  }
  if (needsOptionsPanel) {
    const toggle = page.getByRole("button", { name: "Options" });
    const panel = page.getByRole("dialog", { name: "Options" });
    if (await panel.isVisible()) {
      await toggle.click();
      await panel.waitFor({ state: "hidden" });
    }
  }
}

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/** Absolute path to a file under the repo root (e.g. test fixtures). */
export function fixturePath(relativePath: string): string {
  return path.join(repoRoot, relativePath);
}

export function pageOverlay(page: Page, pageIndex = 0): Locator {
  return page.locator(`[data-page-overlay="${pageIndex}"]`);
}

export type ViewBoxSize = { viewWidth: number; viewHeight: number };

/** Parses `viewBox="0 0 W H"` on the page overlay SVG. */
export async function readViewBox(overlay: Locator): Promise<ViewBoxSize> {
  const viewBox = await overlay.getAttribute("viewBox");
  if (!viewBox) {
    throw new Error("overlay missing viewBox");
  }
  const parts = viewBox.trim().split(/\s+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
    throw new Error(`invalid viewBox: ${viewBox}`);
  }
  return { viewWidth: parts[2]!, viewHeight: parts[3]! };
}

/**
 * Maps a point from overlay view space (PDF viewBox units, same as segment
 * `x1`/`y1` and fixture specs) to viewport pixels for Playwright `mouse` APIs.
 * E2e assertions and drag targets are expressed in view points; the browser
 * only accepts screen coordinates. `box` is the overlay SVG's `boundingBox()`,
 * and mapping is linear because the overlay stretches its viewBox to that box.
 */
export function viewPointToClient(
  box: { x: number; y: number; width: number; height: number },
  view: ViewBoxSize,
  point: { x: number; y: number },
): { x: number; y: number } {
  return {
    x: box.x + (point.x / view.viewWidth) * box.width,
    y: box.y + (point.y / view.viewHeight) * box.height,
  };
}

/** View-space point as CSS pixels relative to the overlay SVG's top-left. */
export function viewPointToOverlayPosition(
  view: ViewBoxSize,
  point: { x: number; y: number },
  overlayBox: { width: number; height: number },
): { x: number; y: number } {
  return {
    x: (point.x / view.viewWidth) * overlayBox.width,
    y: (point.y / view.viewHeight) * overlayBox.height,
  };
}

async function overlayBoxAndView(
  page: Page,
  pageIndex: number,
): Promise<{
  overlay: Locator;
  box: { x: number; y: number; width: number; height: number };
  view: ViewBoxSize;
}> {
  const overlay = pageOverlay(page, pageIndex);
  const box = await overlay.boundingBox();
  if (!box) {
    throw new Error(`page overlay ${pageIndex} has no layout box`);
  }
  const view = await readViewBox(overlay);
  return { overlay, box, view };
}

/** Opens a PDF via the hidden app file input and waits for page 1 canvas. */
export async function openPdfFixture(
  page: Page,
  relativePath: string,
): Promise<void> {
  await page
    .locator('.app-file-input[accept*=".pdf"]')
    .setInputFiles(fixturePath(relativePath));
  await page.locator('[data-page-number="1"]').waitFor({ state: "visible" });
  await pageOverlay(page, 0).waitFor({ state: "visible" });
}

/** Primary-button drag mapped from view-space coordinates onto the overlay. */
export async function dragInViewSpace(
  page: Page,
  pageIndex: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  const { overlay, box, view } = await overlayBoxAndView(page, pageIndex);
  await overlay.dragTo(overlay, {
    sourcePosition: viewPointToOverlayPosition(view, from, box),
    targetPosition: viewPointToOverlayPosition(view, to, box),
    force: true,
  });
}

/** View-space center of the selected grid's move grip. */
export async function readMoveHandleCenter(
  page: Page,
  pageIndex = 0,
): Promise<{ x: number; y: number }> {
  const overlay = pageOverlay(page, pageIndex);
  const handle = overlay.locator('[data-move-handle="true"]');
  await handle.waitFor({ state: "visible" });
  const x = Number(await handle.getAttribute("x"));
  const y = Number(await handle.getAttribute("y"));
  const width = Number(await handle.getAttribute("width"));
  const height = Number(await handle.getAttribute("height"));
  return { x: x + width / 2, y: y + height / 2 };
}

/** Primary-button drag starting on the move grip, by view-space delta. */
export async function dragFromMoveHandle(
  page: Page,
  pageIndex: number,
  delta: { x: number; y: number },
): Promise<void> {
  const center = await readMoveHandleCenter(page, pageIndex);
  await dragInViewSpace(page, pageIndex, center, {
    x: center.x + delta.x,
    y: center.y + delta.y,
  });
}

/** Single primary click at a view-space point on the overlay. */
export async function clickInViewSpace(
  page: Page,
  pageIndex: number,
  point: { x: number; y: number },
): Promise<void> {
  const { overlay, box, view } = await overlayBoxAndView(page, pageIndex);
  await overlay.click({
    position: viewPointToOverlayPosition(view, point, box),
    force: true,
  });
}

export type SegmentLineCoords = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  removed: boolean;
};

/** Grid segment lines drawn on the overlay (view-space coordinates). */
export async function readSegmentLines(
  overlay: Locator,
): Promise<SegmentLineCoords[]> {
  return overlay.locator(":scope > line").evaluateAll((nodes) =>
    nodes.map((node) => {
      const el = node as SVGLineElement;
      return {
        x1: Number(el.getAttribute("x1")),
        y1: Number(el.getAttribute("y1")),
        x2: Number(el.getAttribute("x2")),
        y2: Number(el.getAttribute("y2")),
        removed: false,
      };
    }),
  );
}

export function activeSegmentCount(lines: SegmentLineCoords[]): number {
  return lines.filter((line) => !line.removed).length;
}

export function verticalLineXs(lines: SegmentLineCoords[]): number[] {
  const xs = new Set<number>();
  for (const line of lines) {
    if (line.removed) {
      continue;
    }
    if (Math.abs(line.x1 - line.x2) < 0.01) {
      xs.add(line.x1);
    }
  }
  return [...xs].sort((a, b) => a - b);
}

export function horizontalLineYs(lines: SegmentLineCoords[]): number[] {
  const ys = new Set<number>();
  for (const line of lines) {
    if (line.removed) {
      continue;
    }
    if (Math.abs(line.y1 - line.y2) < 0.01) {
      ys.add(line.y1);
    }
  }
  return [...ys].sort((a, b) => a - b);
}
