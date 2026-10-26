import { test, expect } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

import {
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../scripts/tableFixtureSpec.ts";
import {
  activeSegmentCount,
  dragInViewSpace,
  openPdfFixture,
  pageOverlay,
  readSegmentLines,
} from "./overlay.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("round-trips a grid through save and load project", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const overlay = pageOverlay(page, 0);
  const linesBefore = await readSegmentLines(overlay);
  expect(activeSegmentCount(linesBefore)).toBe(24);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("project.zip");
  const savePath = await download.path();
  expect(savePath).toBeTruthy();

  await page.goto("/");
  await page.getByLabel("Project zip file").setInputFiles(savePath!);
  await page.locator('[data-page-number="1"]').waitFor({ state: "visible" });
  await pageOverlay(page, 0).waitFor({ state: "visible" });

  const linesAfter = await readSegmentLines(pageOverlay(page, 0));
  expect(activeSegmentCount(linesAfter)).toBe(24);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("keeps the open document when project hash does not match", async ({
  page,
}) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project" }).click();
  const download = await downloadPromise;
  const savePath = await download.path();
  expect(savePath).toBeTruthy();

  const zipBytes = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of zipBytes) {
    chunks.push(Buffer.from(chunk));
  }
  const files = unzipSync(Buffer.concat(chunks));
  const jsonText = strFromU8(files["project.json"]!);
  const json = JSON.parse(jsonText) as { sourceSha256: string };
  json.sourceSha256 = "0".repeat(64);
  const tampered = zipSync({
    "source.pdf": files["source.pdf"]!,
    "project.json": strToU8(JSON.stringify(json)),
  });
  const tamperedPath = savePath!.replace(
    /project\.zip$/,
    "tampered-project.zip",
  );
  const fs = await import("node:fs/promises");
  await fs.writeFile(tamperedPath, tampered);

  await page.getByLabel("Project zip file").setInputFiles(tamperedPath);
  await expect(page.getByRole("alert")).toContainText(/hash mismatch/i);
  expect(activeSegmentCount(await readSegmentLines(pageOverlay(page, 0)))).toBe(
    24,
  );
});

test("shows a warning for grids on pages not in the PDF", async ({ page }) => {
  await openPdfFixture(page, tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName));
  await page.getByRole("checkbox", { name: "Suggest from text" }).uncheck();
  await page.getByRole("button", { name: "Create grid" }).click();
  await dragInViewSpace(page, 0, { x: 100, y: 200 }, { x: 400, y: 500 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project" }).click();
  const download = await downloadPromise;
  const savePath = await download.path();
  expect(savePath).toBeTruthy();

  const zipBytes = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of zipBytes) {
    chunks.push(Buffer.from(chunk));
  }
  const files = unzipSync(Buffer.concat(chunks));
  const json = JSON.parse(strFromU8(files["project.json"]!)) as {
    grids: Record<string, unknown>[];
  };
  json.grids.push({
    id: "extra-page-grid",
    pageIndex: 99,
    colBoundaries: [0, 50, 100],
    rowBoundaries: [0, 40, 80],
    removedSegments: [],
  });
  const modified = zipSync({
    "source.pdf": files["source.pdf"]!,
    "project.json": strToU8(JSON.stringify(json)),
  });
  const modifiedPath = savePath!.replace(
    /project\.zip$/,
    "missing-page-project.zip",
  );
  const fs = await import("node:fs/promises");
  await fs.writeFile(modifiedPath, modified);

  await page.goto("/");
  await page.getByLabel("Project zip file").setInputFiles(modifiedPath);
  await pageOverlay(page, 0).waitFor({ state: "visible" });
  await expect(page.getByRole("status")).toContainText(/not in this PDF/i);
  expect(activeSegmentCount(await readSegmentLines(pageOverlay(page, 0)))).toBe(
    24,
  );
});
