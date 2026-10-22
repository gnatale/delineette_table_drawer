import { test, expect, type Page } from "@playwright/test";

import { MIN_BOUNDARY_GAP_PT } from "../src/core/types.ts";
import {
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../scripts/tableFixtureSpec.ts";
import {
  activeSegmentCount,
  clickInViewSpace,
  dragInViewSpace,
  horizontalLineYs,
  openPdfFixture,
  pageOverlay,
  readSegmentLines,
  readViewBox,
  verticalLineXs,
} from "./overlay.ts";

/* Run scenarios in file order; skip the rest if one fails (each test still
 * reloads the app in beforeEach). */
test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("shows empty state and disabled span actions before a PDF is open", async ({
  page,
}) => {
  await expect(page.getByText("Open a PDF to get started.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Split row" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Split column" }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: "Remove row" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Remove column" }),
  ).toBeDisabled();
});

test("shows canvas and overlay after open; span actions stay disabled until a grid exists", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await expect(page.locator('[data-page-number="1"]')).toBeVisible();
  await expect(pageOverlay(page, 0)).toBeVisible();
  await expect(page.getByRole("button", { name: "Split row" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Split column" }),
  ).toBeDisabled();
});

test("creates a uniform 3×3 grid when suggest is off", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("3");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("3");
  await page.getByRole("button", { name: "Create grid" }).click();

  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const overlay = pageOverlay(page, 0);
  await expect(overlay.locator('[data-selection="true"]')).toBeVisible();
  const lines = await readSegmentLines(overlay);
  expect(activeSegmentCount(lines)).toBe(24);
});

test("downloads annotated PDF after creating a grid", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("annotated.pdf");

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
  await page.getByRole("button", { name: "Create grid" }).click();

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
  await page.getByRole("checkbox", { name: "Suggest from text" }).check();
  await page.getByRole("button", { name: "Create grid" }).click();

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

test("moves the selected grid when dragging the interior", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("2");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });

  const before = await readSegmentLines(pageOverlay(page, 0));

  await page.getByRole("button", { name: "Select" }).click();
  const delta = { x: 24, y: 18 };
  await dragInViewSpace(
    page,
    0,
    { x: 150, y: 250 },
    { x: 150 + delta.x, y: 250 + delta.y },
  );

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

test("drags an internal vertical boundary and clamps to the neighbor gap", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("2");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("3");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 400 });

  const overlay = pageOverlay(page, 0);
  const beforeXs = verticalLineXs(await readSegmentLines(overlay));
  expect(beforeXs).toEqual([100, 200, 300, 400]);

  await page.getByRole("button", { name: "Select" }).click();
  await dragInViewSpace(page, 0, { x: 200, y: 300 }, { x: 350, y: 300 });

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
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("1");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 280 });

  await page.getByRole("button", { name: "Select" }).click();
  await clickInViewSpace(page, 0, { x: 150, y: 240 });

  await expect(page.getByRole("button", { name: "Remove row" })).toBeDisabled();

  const overlay = pageOverlay(page, 0);
  const verticalBefore = verticalLineXs(await readSegmentLines(overlay)).length;

  await page.getByRole("button", { name: "Split column" }).click();
  const verticalAfterSplit = verticalLineXs(
    await readSegmentLines(overlay),
  ).length;
  expect(verticalAfterSplit).toBe(verticalBefore + 1);

  await page.getByRole("button", { name: "Remove column" }).click();
  const verticalAfterRemove = verticalLineXs(
    await readSegmentLines(overlay),
  ).length;
  expect(verticalAfterRemove).toBe(verticalBefore);
});

test("remove-segment tool toggles data-removed on a segment", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("2");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });

  await page.getByRole("button", { name: "Remove segment" }).click();
  const target = { x: 100, y: 250 };
  await clickInViewSpace(page, 0, target);

  const overlay = pageOverlay(page, 0);
  await expect
    .poll(async () => {
      const lines = await readSegmentLines(overlay);
      return lines.some(
        (line) =>
          line.removed &&
          Math.abs(line.x1 - target.x) < 0.5 &&
          Math.abs(line.x2 - target.x) < 0.5,
      );
    })
    .toBe(true);

  await clickInViewSpace(page, 0, target);
  await expect
    .poll(async () => {
      const lines = await readSegmentLines(overlay);
      return lines.some(
        (line) =>
          !line.removed &&
          Math.abs(line.x1 - target.x) < 0.5 &&
          Math.abs(line.x2 - target.x) < 0.5,
      );
    })
    .toBe(true);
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

  await page.getByRole("button", { name: "Create grid" }).click();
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
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("2");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("2");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 300, y: 400 });
}

test("Undo is disabled before any edit and after open", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("one interior drag then Undo restores segment positions", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await createUniformGrid2x2(page);

  const before = await readSegmentLines(pageOverlay(page, 0));

  await page.getByRole("button", { name: "Select" }).click();
  const delta = { x: 30, y: 12 };
  await dragInViewSpace(
    page,
    0,
    { x: 150, y: 250 },
    { x: 150 + delta.x, y: 250 + delta.y },
  );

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

  await page.getByRole("button", { name: "Delete grid" }).click();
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

  await page.getByRole("button", { name: "Select" }).click();
  await dragInViewSpace(page, 0, { x: 150, y: 250 }, { x: 200, y: 280 });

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

  await page.getByRole("button", { name: "Select" }).click();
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

  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("spinbutton", { name: "Rows" }).fill("3");
  await page.getByRole("spinbutton", { name: "Columns" }).fill("3");
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 80, y: 80 }, { x: 700, y: 520 });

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
