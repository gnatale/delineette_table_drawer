import { test, expect } from "@playwright/test";

import {
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../scripts/tableFixtureSpec.ts";
import { openPdfFixture } from "./overlay.ts";

const phoneHint = "Drawing tables needs a computer with a mouse.";

test.describe("desktop", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("does not show phone-only hints or blocking dialog", async ({
    page,
  }) => {
    await expect(page.getByText(phoneHint)).toBeHidden();
    await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
    await expect(
      page.getByRole("dialog", { name: "Open Delineette on a computer" }),
    ).toBeHidden();
  });

  test("narrow viewport still treats the client as desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 520, height: 640 });
    await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
    await expect(
      page.getByRole("dialog", { name: "Open Delineette on a computer" }),
    ).toBeHidden();
    await expect(page.getByRole("radio", { name: "Create" })).toBeEnabled();
  });
});
