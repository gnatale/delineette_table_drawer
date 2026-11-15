import { describe, expect, it } from "vitest";

import { suggestGridFromText } from "../core/suggestGrid.ts";
import type { Rect } from "../core/types.ts";
import {
  SIMPLE_TABLE_FIXTURE,
  tableFixturePath,
} from "../../scripts/tableFixtureSpec.ts";
import type { TablePdfRect } from "../../scripts/tableFixtureSpec.ts";
import { pageGeometryFromProxy } from "./pageGeometry.ts";
import { effectiveRotate, type QuarterTurn } from "./rotation.ts";
import { loadFixturePage } from "./test/loadFixturePage.ts";
import { loadTextRuns } from "./textBoxes.ts";
import { pdfPointToView, type PageGeometry } from "./viewSpace.ts";

function pdfUserRectToViewBox(
  geometry: PageGeometry,
  rect: TablePdfRect,
  rotation: QuarterTurn,
): Rect {
  const topLeft = pdfPointToView(
    geometry,
    { x: rect.xMin, y: rect.yMax },
    rotation,
  );
  const bottomRight = pdfPointToView(
    geometry,
    { x: rect.xMax, y: rect.yMin },
    rotation,
  );
  return {
    xMin: Math.min(topLeft.x, bottomRight.x),
    xMax: Math.max(topLeft.x, bottomRight.x),
    yMin: Math.min(topLeft.y, bottomRight.y),
    yMax: Math.max(topLeft.y, bottomRight.y),
  };
}

function internalBoundaries(boundaries: number[]): number[] {
  return boundaries.slice(1, -1);
}

function assertNear(actual: number, expected: number, tolerance: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

async function suggestForRotation(rotationOffset: number) {
  const page = await loadFixturePage(
    tableFixturePath(SIMPLE_TABLE_FIXTURE.fileName),
  );
  const geometry = pageGeometryFromProxy(page);
  const rotation = effectiveRotate(geometry.pdfRotate, rotationOffset);
  const runs = await loadTextRuns(page, geometry, rotation);
  const bbox = pdfUserRectToViewBox(
    geometry,
    SIMPLE_TABLE_FIXTURE.tablePdf,
    rotation,
  );
  const result = suggestGridFromText(runs, bbox);
  return { result, bbox, rotation, geometry, runs };
}

describe("suggestGridFromText integration", () => {
  it("loads table cell strings from the simple-table fixture", async () => {
    const { runs } = await suggestForRotation(0);
    const texts = runs.map((r) => r.text).sort();
    expect(texts).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
  });

  it("suggests 2×3 table gutters at rotate 0", async () => {
    const { result, bbox } = await suggestForRotation(0);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.colBoundaries[0]).toBeCloseTo(bbox.xMin, 2);
    expect(result.colBoundaries.at(-1)).toBeCloseTo(bbox.xMax, 2);
    expect(result.rowBoundaries[0]).toBeCloseTo(bbox.yMin, 2);
    expect(result.rowBoundaries.at(-1)).toBeCloseTo(bbox.yMax, 2);

    const colInternals = internalBoundaries(result.colBoundaries);
    const rowInternals = internalBoundaries(result.rowBoundaries);
    expect(colInternals).toHaveLength(2);
    expect(rowInternals).toHaveLength(1);

    for (const expected of SIMPLE_TABLE_FIXTURE.expectedColumnGutterCenters) {
      const match = colInternals.some((x) => Math.abs(x - expected) <= 8);
      expect(match).toBe(true);
    }
    assertNear(rowInternals[0]!, SIMPLE_TABLE_FIXTURE.expectedRowMidpoint, 8);
  });

  it("suggests a 2×3 layout at effectiveRotate 90 with axes swapped in view space", async () => {
    const { result, bbox } = await suggestForRotation(90);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.colBoundaries[0]).toBeCloseTo(bbox.xMin, 2);
    expect(result.colBoundaries.at(-1)).toBeCloseTo(bbox.xMax, 2);
    expect(result.rowBoundaries[0]).toBeCloseTo(bbox.yMin, 2);
    expect(result.rowBoundaries.at(-1)).toBeCloseTo(bbox.yMax, 2);

    expect(internalBoundaries(result.colBoundaries)).toHaveLength(1);
    expect(internalBoundaries(result.rowBoundaries)).toHaveLength(2);

    const rowInternals = internalBoundaries(result.rowBoundaries);
    for (const expected of SIMPLE_TABLE_FIXTURE.expectedColumnGutterCenters) {
      const match = rowInternals.some((y) => Math.abs(y - expected) <= 8);
      expect(match).toBe(true);
    }
    assertNear(internalBoundaries(result.colBoundaries)[0]!, 674.16, 8);
  });
});
