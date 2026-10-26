import { test, expect } from "@playwright/test";

import { openPdfFixture } from "./overlay.ts";

const MULTIPAGE = "test-fixtures/multipage-20-blank.pdf";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("rotation controls disabled before a PDF is open", async ({ page }) => {
  await expect(
    page.getByRole("button", { name: "Rotate 90 degrees clockwise" }),
  ).toBeDisabled();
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
      .locator(".page-sidebar__rotation"),
  ).toHaveText("90°");
  await expect(
    page
      .getByRole("button", { name: "Page 2" })
      .locator(".page-sidebar__rotation"),
  ).toHaveText("90°");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(
    page
      .getByRole("button", { name: "Page 1" })
      .locator(".page-sidebar__rotation"),
  ).toHaveCount(0);
});
