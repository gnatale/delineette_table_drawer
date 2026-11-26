import { test, expect } from "@playwright/test";

import { openPdfFixture } from "./overlay.ts";

const MULTIPAGE = "test-fixtures/multipage-20-blank.pdf";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("page sidebar controls hidden before a PDF is open", async ({ page }) => {
  await expect(
    page.getByRole("button", { name: "Pages", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Rotate 90 degrees clockwise" }),
  ).toHaveCount(0);
});

test("zoom buttons are disabled before a PDF is open and enabled after", async ({
  page,
}) => {
  const zoomButtons = ["Zoom out", "Zoom in", "Fit width"];
  for (const name of zoomButtons) {
    await expect(page.getByRole("button", { name })).toBeDisabled();
  }
  await openPdfFixture(page, "test-fixtures/multipage-blank.pdf");
  for (const name of zoomButtons) {
    await expect(page.getByRole("button", { name })).toBeEnabled();
  }
});

test("releasing Space after pan does not re-trigger zoom on the focused button", async ({
  page,
}) => {
  await openPdfFixture(page, "test-fixtures/multipage-blank.pdf");
  await page.getByRole("button", { name: "Zoom out" }).click();
  const zoomLabel = page.locator(".toolbar-zoom-label");
  const zoomAfterClick = await zoomLabel.textContent();

  let fileChooserOpened = false;
  page.on("filechooser", () => {
    fileChooserOpened = true;
  });

  await page.keyboard.down("Space");
  await page.keyboard.down("Space");

  const scroll = page.locator(".document-scroll");
  const box = await scroll.boundingBox();
  if (!box) {
    throw new Error("missing document scroll");
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await page.keyboard.up("Space");

  await expect(zoomLabel).toHaveText(zoomAfterClick ?? "");
  expect(fileChooserOpened).toBe(false);
});

test("a page wider than the viewport can scroll to both horizontal edges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 520, height: 640 });
  await openPdfFixture(page, "test-fixtures/multipage-blank.pdf");

  const scroll = page.locator(".document-scroll");
  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  for (let i = 0; i < 8; i += 1) {
    const overflows = await scroll.evaluate((el) => {
      const pageEl = el.querySelector("[data-page-wrapper='1']");
      return (
        pageEl instanceof HTMLElement &&
        pageEl.getBoundingClientRect().width > el.clientWidth + 8
      );
    });
    if (overflows) {
      break;
    }
    await zoomIn.click();
  }

  const edges = await scroll.evaluate((el) => {
    const pageEl = el.querySelector("[data-page-wrapper='1']");
    if (!(pageEl instanceof HTMLElement)) {
      throw new Error("missing page");
    }
    const contentLeft = (node: HTMLElement) => {
      const scrollRect = el.getBoundingClientRect();
      const pageRect = node.getBoundingClientRect();
      return {
        left: pageRect.left - scrollRect.left + el.scrollLeft,
        right: pageRect.right - scrollRect.left + el.scrollLeft,
      };
    };
    const content = contentLeft(pageEl);
    el.scrollLeft = 0;
    const atStart =
      pageEl.getBoundingClientRect().left - el.getBoundingClientRect().left;
    el.scrollLeft = el.scrollWidth - el.clientWidth;
    const atEnd =
      pageEl.getBoundingClientRect().right - el.getBoundingClientRect().right;
    return {
      pageWidth: content.right - content.left,
      pageLeft: content.left,
      pageRight: content.right,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      atStart,
      atEnd,
    };
  });

  expect(edges.pageWidth).toBeGreaterThan(edges.clientWidth);
  expect(edges.pageLeft).toBeGreaterThanOrEqual(-1);
  expect(edges.pageRight).toBeLessThanOrEqual(edges.scrollWidth + 1);
  expect(edges.atStart).toBeGreaterThanOrEqual(-1);
  expect(edges.atStart).toBeLessThanOrEqual(1);
  expect(edges.atEnd).toBeGreaterThanOrEqual(-1);
  expect(edges.atEnd).toBeLessThanOrEqual(1);
});

test("a page narrower than the viewport stays fully visible and centered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await openPdfFixture(page, "test-fixtures/multipage-blank.pdf");

  const placed = await page.locator(".document-scroll").evaluate((el) => {
    const pageEl = el.querySelector("[data-page-wrapper='1']");
    if (!(pageEl instanceof HTMLElement)) {
      throw new Error("missing page");
    }
    const scrollRect = el.getBoundingClientRect();
    const pageRect = pageEl.getBoundingClientRect();
    return {
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      insetLeft: pageRect.left - scrollRect.left,
      insetRight: scrollRect.right - pageRect.right,
    };
  });

  expect(placed.scrollWidth).toBeLessThanOrEqual(placed.clientWidth + 1);
  expect(placed.insetLeft).toBeGreaterThan(0);
  expect(Math.abs(placed.insetLeft - placed.insetRight)).toBeLessThan(2);
});

test("virtualizes offscreen pages on a multipage PDF", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await openPdfFixture(page, MULTIPAGE);
  await expect(
    page.getByRole("button", { name: "Page 1", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-page-number="1"]')).toBeVisible();
  await expect(page.locator('[data-page-number="20"]')).toHaveCount(0);

  await page.getByRole("button", { name: "Page 20" }).click();
  await expect(page.locator('[data-page-number="20"]')).toBeVisible();
});

test("rotate CW on two selected pages shows offset indicator", async ({
  page,
}) => {
  await openPdfFixture(page, "test-fixtures/multipage-blank.pdf");
  await page.getByRole("button", { name: "Page 1" }).click();
  await page
    .getByRole("button", { name: "Page 2" })
    .click({ modifiers: ["ControlOrMeta"] });
  await page
    .getByRole("button", { name: "Rotate 90 degrees clockwise" })
    .click();

  await expect(
    page
      .getByRole("button", { name: "Page 1" })
      .locator(".page-sidebar__badge"),
  ).toHaveText("90°");
  await expect(
    page
      .getByRole("button", { name: "Page 2" })
      .locator(".page-sidebar__badge"),
  ).toHaveText("90°");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(
    page
      .getByRole("button", { name: "Page 1" })
      .locator(".page-sidebar__badge"),
  ).toHaveCount(0);
});
