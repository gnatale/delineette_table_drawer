import { test, expect, type Page } from "@playwright/test";

import { MIN_BOUNDARY_GAP_PT } from "../src/core/types.ts";
import { GRID_PANEL_INSET_PX } from "../src/ui/overlay/gridPanelPosition.ts";
import {
  REPEATED_TABLE_FIXTURE,
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../scripts/tableFixtureSpec.ts";
import {
  activeSegmentCount,
  clickInViewSpace,
  dragFromMoveHandle,
  dragInViewSpace,
  horizontalLineYs,
  armCreateGridTool,
  openPdfFixture,
  pageOverlay,
  readSegmentLines,
  readViewBox,
  verticalLineXs,
} from "./overlay.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("shows empty state before a PDF is open", async ({ page }) => {
  await expect(
    page
      .locator(".document-empty")
      .getByRole("button", { name: "Open PDF", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Runs in your browser" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Your PDFs are never uploaded or stored" }),
  ).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "No cookies or analytics" }),
  ).toBeVisible();
  await expect(
    page.getByText('Provided "as is"', { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Watch the tutorial" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Contact me on LinkedIn" }),
  ).toBeVisible();
  await expect(page.locator("[data-grid-panel]")).toHaveCount(0);
});

test("help popover with tutorial and support links stays available after a PDF opens", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await expect(page.locator(".document-empty")).toHaveCount(0);
  await page.getByRole("button", { name: "Help" }).click();
  const help = page.getByRole("dialog", { name: "Help" });
  await expect(
    help.getByRole("link", { name: "Watch the tutorial" }),
  ).toBeVisible();
  await expect(
    help.getByRole("link", { name: "Contact me on LinkedIn" }),
  ).toHaveAttribute("href", /^https:\/\/www\.linkedin\.com\/in\//);
  await page.keyboard.press("Escape");
  await expect(help).toHaveCount(0);
});

test("shows floating grid panel with tools after open; cell actions stay visible and disabled until a grid is selected", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await expect(page.locator('[data-page-number="1"]')).toBeVisible();
  await expect(pageOverlay(page, 0)).toBeVisible();
  const panel = page.locator("[data-grid-panel]");
  await expect(panel).toBeVisible();
  await expect(page.getByRole("radio", { name: "Create" })).toBeChecked();
  const createBox = await panel
    .getByRole("radio", { name: "Create" })
    .boundingBox();
  const selectBox = await panel
    .getByRole("radio", { name: "Select" })
    .boundingBox();
  const applyBox = await panel
    .getByRole("button", { name: "Apply grid to similar tables" })
    .boundingBox();
  expect(createBox).not.toBeNull();
  expect(selectBox).not.toBeNull();
  expect(applyBox).not.toBeNull();
  expect(createBox!.x).toBeLessThan(selectBox!.x);
  expect(selectBox!.x).toBeLessThan(applyBox!.x);
  const cellActions = [
    "Merge selected cells",
    "Unmerge selected cells",
    "Split selected row",
    "Split selected columns",
    "Delete selected row",
    "Delete selected column",
    "Delete selected grid",
  ];
  for (const name of cellActions) {
    await expect(
      panel.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
  }

  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 80, y: 120 }, { x: 320, y: 280 });
  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 120, y: 160 });
  await expect(
    panel.getByRole("button", { name: "Delete selected grid", exact: true }),
  ).toBeEnabled();
  await expect(
    panel.getByRole("button", { name: "Split selected row", exact: true }),
  ).toBeEnabled();
  await expect(
    panel.getByRole("button", { name: "Merge selected cells", exact: true }),
  ).toBeDisabled();
});

test("creates a uniform 3×3 grid when suggest is off", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "3",
    columns: "3",
  });

  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const overlay = pageOverlay(page, 0);
  await expect(overlay.locator('[data-selection="true"]')).toBeVisible();
  const lines = await readSegmentLines(overlay);
  expect(activeSegmentCount(lines)).toBe(24);
});

test("downloads annotated PDF after creating a grid", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, { suggestFromText: false });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("simple-table-annotated.pdf");

  const savePath = await download.path();
  expect(savePath).toBeTruthy();
  const header = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of header) {
    chunks.push(Buffer.from(chunk));
  }
  const bytes = Buffer.concat(chunks);
  expect(bytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
});

test("ignores a create drag smaller than MIN_BOUNDARY_GAP_PT on either axis", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page);

  const gap = MIN_BOUNDARY_GAP_PT - 0.5;
  await dragInViewSpace(
    page,
    0,
    { x: 120, y: 120 },
    { x: 120 + gap, y: 120 + gap },
  );

  const lines = await readSegmentLines(pageOverlay(page, 0));
  expect(activeSegmentCount(lines)).toBe(0);
});

test("suggests a grid from text in the simple-table region", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, { suggestFromText: true });

  await dragInViewSpace(page, 0, { x: 80, y: 87 }, { x: 456, y: 157 });

  const overlay = pageOverlay(page, 0);
  /* Suggestion yields 2×3 cells → 4 column boundaries × 2 row spans vertical (8) plus
   * 3 row boundaries × 3 column spans horizontal (9) drawable segments. */
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay)))
    .toBe(17);

  const lines = await readSegmentLines(overlay);
  const xs = verticalLineXs(lines);
  for (const expected of SIMPLE_TABLE_FIXTURE.expectedColumnGutterCenters) {
    expect(xs.some((x) => Math.abs(x - expected) < 1)).toBe(true);
  }
  const ys = horizontalLineYs(lines);
  expect(
    ys.some((y) => Math.abs(y - SIMPLE_TABLE_FIXTURE.expectedRowMidpoint) <= 8),
  ).toBe(true);
});

test("interior drag selects cells without moving grid lines", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  const overlay = pageOverlay(page, 0);
  const before = await readSegmentLines(overlay);

  await page.getByRole("radio", { name: "Select" }).click();
  await dragInViewSpace(page, 0, { x: 150, y: 250 }, { x: 250, y: 350 });

  const after = await readSegmentLines(overlay);
  expect(after.length).toBe(before.length);
  for (let i = 0; i < before.length; i += 1) {
    const a = after[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1, 1);
    expect(a.x2).toBeCloseTo(b.x2, 1);
    expect(a.y1).toBeCloseTo(b.y1, 1);
    expect(a.y2).toBeCloseTo(b.y2, 1);
  }

  const selectionWidth = await overlay
    .locator(".page-overlay__selection-cell")
    .evaluate((el) => Number(el.getAttribute("width")));
  expect(selectionWidth).toBeGreaterThan(90);
});

test("moves the selected grid when dragging the move grip", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });

  const before = await readSegmentLines(pageOverlay(page, 0));

  await page.getByRole("radio", { name: "Select" }).click();
  const delta = { x: 24, y: 18 };
  await dragFromMoveHandle(page, 0, delta);

  const after = await readSegmentLines(pageOverlay(page, 0));
  expect(after.length).toBe(before.length);
  for (let i = 0; i < before.length; i += 1) {
    const a = after[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1 + delta.x, 1);
    expect(a.x2).toBeCloseTo(b.x2 + delta.x, 1);
    expect(a.y1).toBeCloseTo(b.y1 + delta.y, 1);
    expect(a.y2).toBeCloseTo(b.y2 + delta.y, 1);
  }
});

test("adds row boundaries when dragging the bottom outer edge with suggest on", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, { suggestFromText: true });
  await dragInViewSpace(page, 0, { x: 80, y: 87 }, { x: 456, y: 110 });

  await page.getByRole("radio", { name: "Select" }).click();
  const overlay = pageOverlay(page, 0);
  const beforeYs = horizontalLineYs(await readSegmentLines(overlay));
  expect(beforeYs).toHaveLength(2);
  const bottomY = Math.max(...beforeYs);
  const beforeXs = verticalLineXs(await readSegmentLines(overlay));

  await dragInViewSpace(
    page,
    0,
    { x: 260, y: bottomY - 2 },
    { x: 260, y: 157 },
  );

  await expect
    .poll(async () => horizontalLineYs(await readSegmentLines(overlay)).length)
    .toBeGreaterThan(2);
  const afterXs = verticalLineXs(await readSegmentLines(overlay));
  expect(afterXs).toEqual(beforeXs);
});

test("does not subdivide the last row when suggest is off", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "1",
    columns: "3",
  });
  await dragInViewSpace(page, 0, { x: 80, y: 87 }, { x: 456, y: 110 });

  await page.getByRole("radio", { name: "Select" }).click();
  const overlay = pageOverlay(page, 0);
  const beforeYs = horizontalLineYs(await readSegmentLines(overlay));
  expect(beforeYs).toHaveLength(2);
  const bottomY = Math.max(...beforeYs);

  await dragInViewSpace(
    page,
    0,
    { x: 260, y: bottomY - 2 },
    { x: 260, y: 157 },
  );

  const afterYs = horizontalLineYs(await readSegmentLines(overlay));
  expect(afterYs).toHaveLength(2);
});

test("drags an internal vertical boundary and clamps to the neighbor gap", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "3",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 400 });

  const overlay = pageOverlay(page, 0);
  const beforeXs = verticalLineXs(await readSegmentLines(overlay));
  expect(beforeXs).toEqual([100, 200, 300, 400]);

  await page.getByRole("radio", { name: "Select" }).click();
  /* y=250 sits on the vertical boundary, not on the top-left move grip. */
  await dragInViewSpace(page, 0, { x: 200, y: 250 }, { x: 350, y: 250 });

  const afterXs = verticalLineXs(await readSegmentLines(overlay));
  expect(afterXs[0]).toBeCloseTo(100, 1);
  expect(afterXs[2]).toBeCloseTo(300, 1);
  expect(afterXs[3]).toBeCloseTo(400, 1);
  expect(afterXs[1]!).toBeLessThanOrEqual(300 - MIN_BOUNDARY_GAP_PT + 0.5);
  expect(afterXs[1]!).toBeGreaterThan(200);
});

test("split column and remove column change vertical line count; remove row disabled for one row span", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "1",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 280 });

  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 150, y: 240 });

  await expect(
    page.getByRole("button", { name: "Delete selected row" }),
  ).toBeDisabled();

  const overlay = pageOverlay(page, 0);
  const verticalBefore = verticalLineXs(await readSegmentLines(overlay)).length;

  await page.getByRole("button", { name: "Split selected columns" }).click();
  const verticalAfterSplit = verticalLineXs(
    await readSegmentLines(overlay),
  ).length;
  expect(verticalAfterSplit).toBe(verticalBefore + 1);

  await page.getByRole("button", { name: "Delete selected column" }).click();
  const verticalAfterRemove = verticalLineXs(
    await readSegmentLines(overlay),
  ).length;
  expect(verticalAfterRemove).toBe(verticalBefore);
});

test("merge cells removes the interior line and unmerge restores it", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });

  await page.getByRole("radio", { name: "Select" }).click();
  await dragInViewSpace(page, 0, { x: 150, y: 250 }, { x: 250, y: 250 });

  const overlay = pageOverlay(page, 0);
  const beforeMerge = activeSegmentCount(await readSegmentLines(overlay));

  await page
    .getByRole("button", { name: "Merge selected cells", exact: true })
    .click();
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay)))
    .toBe(beforeMerge - 1);

  const interiorX = 200;
  const linesAfterMerge = await readSegmentLines(overlay);
  expect(
    linesAfterMerge.some(
      (line) =>
        Math.abs(line.x1 - interiorX) < 0.5 &&
        Math.abs(line.x2 - interiorX) < 0.5 &&
        Math.abs(line.y1 - 200) < 0.5,
    ),
  ).toBe(false);

  await clickInViewSpace(page, 0, { x: 250, y: 250 });
  const selectionWidth = await overlay
    .locator(".page-overlay__selection-cell")
    .evaluate((el) => Number(el.getAttribute("width")));
  expect(selectionWidth).toBeGreaterThan(90);

  await page
    .getByRole("button", { name: "Unmerge selected cells", exact: true })
    .click();
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay)))
    .toBe(beforeMerge);
});

test("merge cells stays disabled when merging would break the rectangle rule", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });

  await page.getByRole("radio", { name: "Select" }).click();
  await dragInViewSpace(page, 0, { x: 150, y: 250 }, { x: 250, y: 250 });
  await page
    .getByRole("button", { name: "Merge selected cells", exact: true })
    .click();

  await dragInViewSpace(page, 0, { x: 150, y: 350 }, { x: 150, y: 250 });
  await expect(
    page.getByRole("button", { name: "Merge selected cells", exact: true }),
  ).toBeDisabled();
});

test("primary-button create drag does not scroll; middle-button drag on the page does", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  const scroll = page.locator(".document-scroll");

  await scroll.evaluate((el) => {
    el.scrollTop = 40;
    el.scrollLeft = 20;
  });
  const beforeCreate = await scroll.evaluate((el) => ({
    top: el.scrollTop,
    left: el.scrollLeft,
  }));

  await armCreateGridTool(page);
  await dragInViewSpace(page, 0, { x: 120, y: 220 }, { x: 320, y: 420 });

  const afterCreate = await scroll.evaluate((el) => ({
    top: el.scrollTop,
    left: el.scrollLeft,
  }));
  expect(afterCreate).toEqual(beforeCreate);

  const overlay = pageOverlay(page, 0);
  const box = await overlay.boundingBox();
  if (!box) {
    throw new Error("overlay missing layout");
  }
  const midX = box.x + box.width / 2;
  const midY = box.y + box.height / 2;
  await page.mouse.move(midX, midY);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(midX + 80, midY + 60);
  await page.mouse.up({ button: "middle" });

  const afterPan = await scroll.evaluate((el) => ({
    top: el.scrollTop,
    left: el.scrollLeft,
  }));
  expect(
    afterPan.top !== beforeCreate.top || afterPan.left !== beforeCreate.left,
  ).toBe(true);
});

async function createUniformGrid2x2(page: Page) {
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "2",
    columns: "2",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });
}

test("Undo is disabled before any edit and after open", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("one move-grip drag then Undo restores segment positions", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  const before = await readSegmentLines(pageOverlay(page, 0));

  await page.getByRole("radio", { name: "Select" }).click();
  const delta = { x: 30, y: 12 };
  await dragFromMoveHandle(page, 0, delta);

  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();

  const afterUndo = await readSegmentLines(pageOverlay(page, 0));
  expect(afterUndo.length).toBe(before.length);
  for (let i = 0; i < before.length; i += 1) {
    const a = afterUndo[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1, 1);
    expect(a.x2).toBeCloseTo(b.x2, 1);
    expect(a.y1).toBeCloseTo(b.y1, 1);
    expect(a.y2).toBeCloseTo(b.y2, 1);
  }
});

test("delete grid then Undo restores segments", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  const before = await readSegmentLines(pageOverlay(page, 0));
  expect(activeSegmentCount(before)).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Delete selected grid" }).click();
  await expect
    .poll(async () =>
      activeSegmentCount(await readSegmentLines(pageOverlay(page, 0))),
    )
    .toBe(0);

  await page.getByRole("button", { name: "Undo" }).click();
  const restored = await readSegmentLines(pageOverlay(page, 0));
  expect(activeSegmentCount(restored)).toBe(activeSegmentCount(before));
});

test("Ctrl/Cmd+Z matches the Undo button", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  const overlay = pageOverlay(page, 0);
  const before = await readSegmentLines(overlay);

  await page.getByRole("radio", { name: "Select" }).click();
  await dragFromMoveHandle(page, 0, { x: 50, y: 30 });

  await page.keyboard.press("ControlOrMeta+KeyZ");
  const afterShortcut = await readSegmentLines(overlay);

  expect(afterShortcut.length).toBe(before.length);
  for (let i = 0; i < before.length; i += 1) {
    const a = afterShortcut[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1, 1);
    expect(a.x2).toBeCloseTo(b.x2, 1);
    expect(a.y1).toBeCloseTo(b.y1, 1);
    expect(a.y2).toBeCloseTo(b.y2, 1);
  }
});

test("arrow nudge moves the grid and Undo restores it", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 150, y: 250 });

  const before = await readSegmentLines(pageOverlay(page, 0));
  const nudge = { x: 1, y: 0 };

  await page.locator(".document-scroll").click();
  await page.keyboard.press("ArrowRight");

  const afterNudge = await readSegmentLines(pageOverlay(page, 0));
  for (let i = 0; i < before.length; i += 1) {
    const a = afterNudge[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1 + nudge.x, 0);
    expect(a.x2).toBeCloseTo(b.x2 + nudge.x, 0);
    expect(a.y1).toBeCloseTo(b.y1 + nudge.y, 0);
    expect(a.y2).toBeCloseTo(b.y2 + nudge.y, 0);
  }

  await page.getByRole("button", { name: "Undo" }).click();
  const afterUndo = await readSegmentLines(pageOverlay(page, 0));
  for (let i = 0; i < before.length; i += 1) {
    const a = afterUndo[i]!;
    const b = before[i]!;
    expect(a.x1).toBeCloseTo(b.x1, 1);
    expect(a.x2).toBeCloseTo(b.x2, 1);
    expect(a.y1).toBeCloseTo(b.y1, 1);
    expect(a.y2).toBeCloseTo(b.y2, 1);
  }
});

test("rotate-90 fixture uses a 792×612 view box and keeps segments inside it", async ({
  page,
}) => {
  await openPdfFixture(
    page,
    "test-fixtures/coordinates/portrait-612x792-rotate90.pdf",
  );

  const overlay = pageOverlay(page, 0);
  const view = await readViewBox(overlay);
  expect(view.viewWidth).toBeCloseTo(792, 0);
  expect(view.viewHeight).toBeCloseTo(612, 0);

  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "3",
    columns: "3",
  });
  /* This page is wide enough that (80, 80) lies under the top-left grid panel. */
  await dragInViewSpace(page, 0, { x: 80, y: 160 }, { x: 700, y: 520 });

  const lines = await readSegmentLines(overlay);
  expect(activeSegmentCount(lines)).toBe(24);
  for (const line of lines) {
    if (line.removed) {
      continue;
    }
    for (const x of [line.x1, line.x2]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(view.viewWidth);
    }
    for (const y of [line.y1, line.y2]) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(view.viewHeight);
    }
  }
});

test("floating grid panel stays fixed while the document scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 400 });
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "4",
    columns: "3",
  });
  await dragInViewSpace(page, 0, { x: 60, y: 50 }, { x: 540, y: 720 });

  await page.getByRole("radio", { name: "Select" }).click();
  const panel = page.locator("[data-grid-panel]");
  await expect(panel).toBeVisible();

  const scroll = page.locator(".document-scroll");
  const scrollBox = await scroll.boundingBox();
  const panelBox = await panel.boundingBox();
  expect(scrollBox).not.toBeNull();
  expect(panelBox).not.toBeNull();

  const inset = 4;
  expect(panelBox!.x).toBeGreaterThanOrEqual(scrollBox!.x + inset - 2);
  expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(
    scrollBox!.y + scrollBox!.height + inset,
  );

  const beforeScroll = await panel.boundingBox();
  await scroll.evaluate((el) => {
    el.scrollTop = Math.min(240, el.scrollHeight - el.clientHeight);
  });
  const afterScroll = await panel.boundingBox();
  expect(afterScroll).not.toBeNull();
  expect(Math.abs(afterScroll!.x - beforeScroll!.x)).toBeLessThan(2);
  expect(Math.abs(afterScroll!.y - beforeScroll!.y)).toBeLessThan(2);
});

test("floating grid panel can be dragged and keeps position when the selection changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "3",
    columns: "3",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });
  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 150, y: 280 });

  const panel = page.locator("[data-grid-panel]");
  await expect(panel).toBeVisible();

  const beforeDrag = await panel.boundingBox();
  expect(beforeDrag).not.toBeNull();
  const scroll = page.locator(".document-scroll");
  const scrollBox = await scroll.boundingBox();
  expect(scrollBox).not.toBeNull();
  expect(
    Math.abs(beforeDrag!.x - scrollBox!.x - GRID_PANEL_INSET_PX),
  ).toBeLessThan(2);
  expect(
    Math.abs(beforeDrag!.y - scrollBox!.y - GRID_PANEL_INSET_PX),
  ).toBeLessThan(2);

  const grip = panel.getByRole("button", { name: "Move panel" });
  const gripBox = await grip.boundingBox();
  expect(gripBox).not.toBeNull();
  const startX = gripBox!.x + gripBox!.width / 2;
  const startY = gripBox!.y + gripBox!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  /* Default is top-left; drag down-right where there is room to move. */
  await page.mouse.move(startX + 160, startY + 120, { steps: 8 });
  await page.mouse.up();

  const afterDrag = await panel.boundingBox();
  expect(afterDrag).not.toBeNull();
  expect(afterDrag!.x - beforeDrag!.x).toBeGreaterThan(80);
  expect(afterDrag!.y - beforeDrag!.y).toBeGreaterThan(40);

  const afterDragPos = { x: afterDrag!.x, y: afterDrag!.y };
  await clickInViewSpace(page, 0, { x: 260, y: 360 });
  const afterSelect = await panel.boundingBox();
  expect(afterSelect).not.toBeNull();
  expect(Math.abs(afterSelect!.x - afterDragPos.x)).toBeLessThan(2);
  expect(Math.abs(afterSelect!.y - afterDragPos.y)).toBeLessThan(2);
});

async function createUniformGrid3x3(page: Page) {
  await armCreateGridTool(page, {
    suggestFromText: false,
    rows: "3",
    columns: "3",
  });
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });
  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 150, y: 280 });
}

async function readHeaderHandle(page: Page, pageIndex = 0) {
  const overlay = pageOverlay(page, pageIndex);
  const handle = overlay.locator('[data-header-handle="true"]');
  const prefix = Number(await handle.getAttribute("data-header-prefix"));
  const y = Number(await handle.getAttribute("y"));
  const height = Number(await handle.getAttribute("height"));
  const x = Number(await handle.getAttribute("x"));
  const width = Number(await handle.getAttribute("width"));
  const gridTopY = Number(
    await overlay.locator(".page-overlay__selection-bbox").getAttribute("y"),
  );
  return {
    prefix,
    boundaryY: y + height / 2,
    dragX: x + width / 2,
    gridTopY,
  };
}

async function readHeaderBand(page: Page, pageIndex = 0) {
  const overlay = pageOverlay(page, pageIndex);
  const band = overlay.locator('[data-header-band="true"]');
  if ((await band.count()) === 0) {
    return null;
  }
  const x = Number(await band.getAttribute("x"));
  const y = Number(await band.getAttribute("y"));
  const width = Number(await band.getAttribute("width"));
  const height = Number(await band.getAttribute("height"));
  return { x, y, width, height, yMax: y + height };
}

test("header handle defaults to one header row and snaps on drag", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid3x3(page);

  const initial = await readHeaderHandle(page, 0);
  expect(initial.prefix).toBe(1);
  expect(initial.boundaryY).toBeCloseTo(300, 0);

  const initialBand = await readHeaderBand(page, 0);
  expect(initialBand).not.toBeNull();
  expect(initialBand!.y).toBeCloseTo(initial.gridTopY, 0);
  expect(initialBand!.yMax).toBeCloseTo(initial.boundaryY, 0);

  await dragInViewSpace(
    page,
    0,
    { x: initial.dragX, y: initial.boundaryY },
    { x: initial.dragX, y: 400 },
  );
  const twoHeaders = await readHeaderHandle(page, 0);
  expect(twoHeaders.prefix).toBe(2);
  expect(twoHeaders.boundaryY).toBeCloseTo(400, 0);

  const twoRowBand = await readHeaderBand(page, 0);
  expect(twoRowBand).not.toBeNull();
  expect(twoRowBand!.y).toBeCloseTo(twoHeaders.gridTopY, 0);
  expect(twoRowBand!.yMax).toBeCloseTo(twoHeaders.boundaryY, 0);

  await dragInViewSpace(
    page,
    0,
    { x: twoHeaders.dragX, y: twoHeaders.boundaryY },
    { x: twoHeaders.dragX, y: twoHeaders.gridTopY },
  );
  const noHeader = await readHeaderHandle(page, 0);
  expect(noHeader.prefix).toBe(0);
  expect(noHeader.boundaryY).toBeCloseTo(200, 0);
  expect(await readHeaderBand(page, 0)).toBeNull();
});

test("one header-handle drag is one undo step", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid3x3(page);

  const before = await readHeaderHandle(page, 0);
  await dragInViewSpace(
    page,
    0,
    { x: before.dragX, y: before.boundaryY },
    { x: before.dragX, y: 400 },
  );
  expect((await readHeaderHandle(page, 0)).prefix).toBe(2);

  await page.getByRole("button", { name: "Undo" }).click();
  expect((await readHeaderHandle(page, 0)).prefix).toBe(before.prefix);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () =>
      activeSegmentCount(await readSegmentLines(pageOverlay(page, 0))),
    )
    .toBe(0);
});

test("apply grid to similar tables copies columns to the second page", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(REPEATED_TABLE_FIXTURE.fileName));
  await armCreateGridTool(page, { suggestFromText: true });
  await dragInViewSpace(page, 0, { x: 80, y: 87 }, { x: 456, y: 157 });
  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 200, y: 120 });

  expect((await readHeaderHandle(page, 0)).prefix).toBe(1);

  const overlay0 = pageOverlay(page, 0);
  const beforeCount = activeSegmentCount(await readSegmentLines(overlay0));
  const beforeXs = verticalLineXs(await readSegmentLines(overlay0));

  await page
    .getByRole("button", { name: "Apply grid to similar tables" })
    .click();

  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  const overlay1 = pageOverlay(page, 1);
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay1)))
    .toBeGreaterThan(0);

  const page1Xs = verticalLineXs(await readSegmentLines(overlay1));
  for (const expected of beforeXs) {
    expect(page1Xs.some((x) => Math.abs(x - expected) < 1)).toBe(true);
  }

  await page.getByRole("button", { name: "Page 1", exact: true }).click();
  await page.getByRole("radio", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 200, y: 120 });
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay0)))
    .toBe(beforeCount);

  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay1)))
    .toBe(0);

  await page.getByRole("button", { name: "Page 1", exact: true }).click();
  await clickInViewSpace(page, 0, { x: 200, y: 120 });
  await expect
    .poll(async () => activeSegmentCount(await readSegmentLines(overlay0)))
    .toBe(beforeCount);
});
