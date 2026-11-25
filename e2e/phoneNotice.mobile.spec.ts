import { test, expect, devices } from "@playwright/test";

import {
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../scripts/tableFixtureSpec.ts";
import { openPdfFixture } from "./overlay.ts";

test.use({ ...devices["Pixel 5"] });

const phoneHint = "Drawing tables needs a computer with a mouse.";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("shows empty-state hint and blocks editing after a PDF opens", async ({
  page,
}) => {
  const empty = page.locator(".document-empty");
  await expect(empty.getByText(phoneHint)).toBeVisible();
  await expect(empty.getByRole("button", { name: "Open PDF" })).toBeEnabled();
  await expect(
    empty.getByRole("button", { name: "Load project" }),
  ).toBeEnabled();

  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  const notice = page.getByRole("dialog", {
    name: "Open Delineette on a computer",
  });
  await expect(notice).toBeVisible();
  await expect(page.locator(".app-main")).toHaveJSProperty("inert", true);
  await expect(
    page
      .locator(".app-main")
      .getByRole("radio", { name: "Create" })
      .click({ trial: true, timeout: 500 }),
  ).rejects.toThrow();
  const box = await notice.boundingBox();
  expect(box).not.toBeNull();
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  expect(box!.width).toBeGreaterThan(viewport!.width * 0.5);
  expect(box!.height).toBeGreaterThan(80);
});
