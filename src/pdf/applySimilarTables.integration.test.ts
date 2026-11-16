import { describe, expect, it } from "vitest";

import {
  applySimilarTables,
  rowCategoriesForHeaderPrefix,
} from "../core/index.ts";
import { suggestGridFromText } from "../core/suggestGrid.ts";
import type { Grid, Rect } from "../core/types.ts";
import {
  REPEATED_TABLE_FIXTURE,
  tableFixturePath,
} from "../../scripts/tableFixtureSpec.ts";
import type { TablePdfRect } from "../../scripts/tableFixtureSpec.ts";
import { pageGeometryFromProxy } from "./pageGeometry.ts";
import { effectiveRotate } from "./rotation.ts";
import { loadFixturePage } from "./test/loadFixturePage.ts";
import { loadTextRuns } from "./textBoxes.ts";
import {
  pdfPointToView,
  type PageGeometry,
  viewSizeForPage,
} from "./viewSpace.ts";

function pdfUserRectToViewBox(
  geometry: PageGeometry,
  rect: TablePdfRect,
  rotation: ReturnType<typeof effectiveRotate>,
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

describe("applySimilarTables integration", () => {
  it("adds one grid on page 2 at the source column x and skips the source page", async () => {
    const relativePath = tableFixturePath(REPEATED_TABLE_FIXTURE.fileName);
    const page0 = await loadFixturePage(relativePath, 1);
    const page1 = await loadFixturePage(relativePath, 2);

    const geometry0 = pageGeometryFromProxy(page0);
    const geometry1 = pageGeometryFromProxy(page1);
    const rotation0 = effectiveRotate(geometry0.pdfRotate, 0);
    const rotation1 = effectiveRotate(geometry1.pdfRotate, 0);
    const runs0 = await loadTextRuns(page0, geometry0, rotation0);
    const runs1 = await loadTextRuns(page1, geometry1, rotation1);
    const bbox = pdfUserRectToViewBox(
      geometry0,
      REPEATED_TABLE_FIXTURE.tablePdf,
      rotation0,
    );
    const suggested = suggestGridFromText(runs0, bbox);
    expect(suggested.ok).toBe(true);
    if (!suggested.ok) {
      return;
    }

    const rowCount = suggested.rowBoundaries.length - 1;
    const source: Grid = {
      id: "source",
      pageIndex: 0,
      colBoundaries: suggested.colBoundaries,
      rowBoundaries: suggested.rowBoundaries,
      rowCategories: rowCategoriesForHeaderPrefix(rowCount, 0),
      removedSegments: [],
    };

    const view0 = viewSizeForPage(geometry0, 0);
    const view1 = viewSizeForPage(geometry1, 0);

    let nextId = 0;
    const added = applySimilarTables({
      source,
      pages: [
        {
          pageIndex: 0,
          viewWidth: view0.viewWidth,
          viewHeight: view0.viewHeight,
          runs: runs0,
        },
        {
          pageIndex: 1,
          viewWidth: view1.viewWidth,
          viewHeight: view1.viewHeight,
          runs: runs1,
        },
      ],
      existingGrids: [source],
      allocateId: () => `new-${(nextId += 1)}`,
    });

    expect(added.filter((grid) => grid.pageIndex === 0)).toHaveLength(0);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      pageIndex: 1,
      colBoundaries: source.colBoundaries,
    });
    expect(added[0]!.rowBoundaries.length - 1).toBe(rowCount);
  });
});
