import { readFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const WORDMARK_PATH = path.join(ROOT, "docs/brand/logo-wordmark.svg");
const OUT_PATH = path.join(ROOT, "public/og-image.png");
const FONT_PATH = path.join(
  ROOT,
  "node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
);

const WIDTH = 1200;
const HEIGHT = 630;
// Matches --color-text-muted, the tagline color in the app's empty card.
const TAGLINE_COLOR = "#555";

/** Builds the 1200×630 layout HTML: wordmark on a white background with the tagline below. */
function buildPreviewHtml(wordmarkDataUri: string, fontBase64: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <style>
    @font-face {
      font-family: "IBM Plex Sans";
      src: url(data:font/woff2;base64,${fontBase64}) format("woff2");
      font-weight: 100 700;
      font-style: normal;
    }
    * { margin: 0; box-sizing: border-box; }
    body {
      width: ${WIDTH}px;
      height: ${HEIGHT}px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      background: #fff;
      font-family: "IBM Plex Sans", sans-serif;
      overflow: hidden;
    }
    .wordmark { width: 860px; height: auto; display: block; }
    .tagline {
      font-size: 32px;
      font-variation-settings: "wght" 600;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: ${TAGLINE_COLOR};
    }
  </style>
</head>
<body>
  <img class="wordmark" src="${wordmarkDataUri}" alt="" />
  <p class="tagline">PDF Table Drawer</p>
</body>
</html>`;
}

/** Renders the preview HTML in Chromium and writes public/og-image.png. */
async function main() {
  const wordmarkSvg = readFileSync(WORDMARK_PATH, "utf8");
  const wordmarkDataUri = `data:image/svg+xml;base64,${Buffer.from(wordmarkSvg).toString("base64")}`;
  const fontBase64 = readFileSync(FONT_PATH).toString("base64");
  const html = buildPreviewHtml(wordmarkDataUri, fontBase64);

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({ path: OUT_PATH, type: "png" });
  await browser.close();
  console.log(`Wrote ${OUT_PATH}`);
}

await main();
