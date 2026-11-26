import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import * as fontkit from "fontkit";

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, "docs/brand/logo-wordmark.svg");
const FONT_PATH = path.join(
  ROOT,
  "node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
);

const TEXT = "Delineette";
const TEXT_WEIGHT = 700;
const TEXT_SIZE = 86;
const LETTER_SPACING_EM = -0.02;
const ACCENT = "#0f6e66";
// Same proportions as the in-app hero logo (Logo.css): padding and grid cell scale with the font size.
const PAD_X = TEXT_SIZE * 0.9;
const PAD_Y = TEXT_SIZE * 0.5;
const GRID_CELL = TEXT_SIZE * 0.23;

/** Turns a glyph run into outlined SVG path elements, applying letter spacing. */
function outlineText(
  run: import("fontkit").GlyphRun,
  startX: number,
  baseline: number,
  scale: number,
  letterSpacing: number,
): { markup: string; width: number } {
  let x = startX;
  const parts: string[] = [];

  for (let i = 0; i < run.glyphs.length; i++) {
    const glyph = run.glyphs[i];
    const position = run.positions[i];
    const originX = x + position.xOffset * scale;
    parts.push(
      `<g transform="translate(${originX.toFixed(2)} ${baseline.toFixed(2)}) scale(${scale} ${-scale})"><path d="${glyph.path.toSVG()}"/></g>`,
    );
    x += position.xAdvance * scale + letterSpacing;
  }

  return { markup: parts.join("\n    "), width: x - startX - letterSpacing };
}

/** Builds grid line path data covering the width and height at the given cell size. */
function gridPath(width: number, height: number, cell: number): string {
  const parts: string[] = [];
  for (let x = 0; x <= width; x += cell) {
    parts.push(`M${x.toFixed(2)} 0V${height.toFixed(2)}`);
  }
  for (let y = 0; y <= height; y += cell) {
    parts.push(`M0 ${y.toFixed(2)}H${width.toFixed(2)}`);
  }
  return parts.join("");
}

/** Builds the teal wordmark over a thin grid that fades out toward the edges. */
function buildWordmarkSvg(): string {
  const baseFont = fontkit.openSync(FONT_PATH);
  const font =
    typeof baseFont.getVariation === "function"
      ? baseFont.getVariation({ wght: TEXT_WEIGHT })
      : baseFont;
  const run = font.layout(TEXT);
  const scale = TEXT_SIZE / font.unitsPerEm;
  const letterSpacing = LETTER_SPACING_EM * TEXT_SIZE;
  const height = TEXT_SIZE + PAD_Y * 2;
  // Center the cap height vertically so the visual weight of the word sits in the middle.
  const baseline = height / 2 + (font.capHeight * scale) / 2;
  const { markup: text, width: textWidth } = outlineText(
    run,
    PAD_X,
    baseline,
    scale,
    letterSpacing,
  );
  const width = textWidth + PAD_X * 2;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width.toFixed(2)}" height="${height.toFixed(2)}" viewBox="0 0 ${width.toFixed(2)} ${height.toFixed(2)}" fill="none">
  <defs>
    <radialGradient id="fade" cx="0.5" cy="0.5" r="0.7071" gradientUnits="objectBoundingBox">
      <stop offset="0.15" stop-color="#fff"/>
      <stop offset="0.72" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="grid-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${width.toFixed(2)}" height="${height.toFixed(2)}">
      <rect width="${width.toFixed(2)}" height="${height.toFixed(2)}" fill="url(#fade)"/>
    </mask>
  </defs>
  <path mask="url(#grid-fade)" d="${gridPath(width, height, GRID_CELL)}" stroke="${ACCENT}" stroke-opacity="0.28" stroke-width="1"/>
  <g fill="${ACCENT}">
    ${text}
  </g>
</svg>
`;
}

mkdirSync(path.dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, buildWordmarkSvg());
console.log(`Wrote ${OUT_PATH}`);
