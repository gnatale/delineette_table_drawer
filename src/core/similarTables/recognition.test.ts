import { describe, expect, it } from "vitest";

import type { PageRow } from "./pageRows.ts";
import {
  cosineSimilarity,
  exemplarsFromPageRows,
  recognizeSourceRows,
  SIMILAR_DATA_ROW_COSINE_THRESHOLD,
  SIMILAR_HEADER_ROW_COSINE_THRESHOLD,
  type Exemplar,
} from "./recognition.ts";

const H_ONE_HEADER = 1;

const VIEW_W = 600;

function pageRow(yMin: number, yMax: number): PageRow {
  return { xMin: 0, xMax: VIEW_W, yMin, yMax, runs: [] };
}

describe("cosineSimilarity", () => {
  it("returns null when either vector has zero norm", () => {
    expect(cosineSimilarity([0, 0], [1, 0])).toBeNull();
    expect(cosineSimilarity([1, 0], [0, 0])).toBeNull();
  });

  it("returns 1 for identical nonzero vectors", () => {
    expect(cosineSimilarity([1, 0, 1], [1, 0, 1])).toBeCloseTo(1);
  });
});

describe("exemplarsFromPageRows", () => {
  const bounds = [0, 10, 20, 30];

  it("throws when rowBoundaries has fewer than two entries", () => {
    expect(() => exemplarsFromPageRows([], [], [0])).toThrow(RangeError);
  });

  it("throws when vectors and pageRows differ in length", () => {
    expect(() =>
      exemplarsFromPageRows([pageRow(5, 6)], [[1], [0]], bounds),
    ).toThrow(RangeError);
  });

  it("assigns anchors to table rows and drops rows outside the grid", () => {
    const rows = [
      pageRow(-5, -4),
      pageRow(4, 6),
      pageRow(14, 16),
      pageRow(29, 31),
      pageRow(40, 42),
    ];
    const vectors = [[1], [2], [3], [4], [5]];
    const ex = exemplarsFromPageRows(rows, vectors, bounds);
    expect(ex).toHaveLength(3);
    expect(ex[0]).toMatchObject({
      tableRowIndex: 0,
      indexWithinRow: 0,
      vector: [2],
    });
    expect(ex[1]).toMatchObject({
      tableRowIndex: 1,
      indexWithinRow: 0,
      vector: [3],
    });
    expect(ex[2]).toMatchObject({
      tableRowIndex: 2,
      indexWithinRow: 0,
      vector: [4],
    });
  });

  it("puts an anchor on an internal boundary in the lower row", () => {
    const rows = [pageRow(4, 6), pageRow(9, 11)];
    const vectors = [[1], [2]];
    const ex = exemplarsFromPageRows(rows, vectors, bounds);
    expect(ex.map((e) => e.tableRowIndex)).toEqual([0, 1]);
  });

  it("includes the top and bottom borders in the first and last rows", () => {
    const rows = [pageRow(0, 2), pageRow(28, 30)];
    const vectors = [[1], [2]];
    const ex = exemplarsFromPageRows(rows, vectors, bounds);
    expect(ex[0]!.tableRowIndex).toBe(0);
    expect(ex[1]!.tableRowIndex).toBe(2);
  });

  it("drops zero vectors and does not advance indexWithinRow for them", () => {
    const rows = [pageRow(5, 6), pageRow(7, 8), pageRow(8.5, 9.5)];
    const vectors = [[0], [1], [2]];
    const ex = exemplarsFromPageRows(rows, vectors, bounds);
    expect(ex).toHaveLength(2);
    expect(ex[0]).toMatchObject({ indexWithinRow: 0, vector: [1] });
    expect(ex[1]).toMatchObject({ indexWithinRow: 1, vector: [2] });
  });

  it("yields no exemplar for a table row with no page row", () => {
    const rows = [pageRow(5, 6), pageRow(25, 26)];
    const vectors = [[1], [2]];
    const ex = exemplarsFromPageRows(rows, vectors, bounds);
    expect(ex.every((e) => e.tableRowIndex !== 1)).toBe(true);
  });
});

describe("recognizeSourceRows", () => {
  it("throws when page vector length differs from exemplar width", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    expect(() => recognizeSourceRows(exemplars, [[1]], H_ONE_HEADER)).toThrow(
      RangeError,
    );
  });

  it("matches joined exemplars in top-to-bottom order", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [0, 1], tableRowIndex: 0, indexWithinRow: 1 },
    ];
    const forward = recognizeSourceRows(
      exemplars,
      [
        [1, 0],
        [0, 1],
        [0, 0],
      ],
      H_ONE_HEADER,
    );
    expect(forward).toHaveLength(1);
    expect(forward[0]).toMatchObject({
      start: 0,
      length: 2,
      tableRowIndex: 0,
    });
    expect(forward[0]!.cosine).toBeCloseTo(1);

    const reverse = recognizeSourceRows(
      exemplars,
      [
        [0, 1],
        [1, 0],
      ],
      H_ONE_HEADER,
    );
    expect(reverse).toEqual([]);
  });

  it("runs longest length first and blocks shorter windows on taken rows", () => {
    const exemplars: Exemplar[] = [
      { vector: [1], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [1], tableRowIndex: 0, indexWithinRow: 1 },
      { vector: [1], tableRowIndex: 1, indexWithinRow: 0 },
    ];
    const pageVectors = [[1], [1]];
    const spans = recognizeSourceRows(exemplars, pageVectors, H_ONE_HEADER);
    expect(spans).toHaveLength(1);
    expect(spans[0]!.cosine).toBeCloseTo(1);
  });

  it("advances by N on a hit and by one on a miss", () => {
    const exemplars: Exemplar[] = [
      { vector: [1], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [1], tableRowIndex: 0, indexWithinRow: 1 },
    ];
    const pageVectors = [[1], [1], [0], [1], [1]];
    const spans = recognizeSourceRows(exemplars, pageVectors, H_ONE_HEADER);
    expect(spans).toHaveLength(2);
    for (const s of spans) {
      expect(s.cosine).toBeCloseTo(1);
    }
    expect(spans.map((s) => s.start)).toEqual([0, 3]);
  });

  it("keeps a hit even when the next overlapping window would score higher", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 1 },
      { vector: [1, 1], tableRowIndex: 1, indexWithinRow: 0 },
    ];
    const pageVectors = [
      [1, 0],
      [1, 0],
      [1, 1],
    ];
    const spans = recognizeSourceRows(exemplars, pageVectors, H_ONE_HEADER);
    expect(spans.some((s) => s.start === 0 && s.length === 2)).toBe(true);
    expect(spans.some((s) => s.start === 1)).toBe(false);
  });

  it("picks the higher cosine among same-length source rows", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [0, 1], tableRowIndex: 1, indexWithinRow: 0 },
    ];
    const spans = recognizeSourceRows(exemplars, [[1, 0]], H_ONE_HEADER);
    expect(spans).toEqual([
      { start: 0, length: 1, tableRowIndex: 0, cosine: 1 },
    ]);
  });

  it("breaks cosine ties with the smaller tableRowIndex", () => {
    const exemplars: Exemplar[] = [
      { vector: [1], tableRowIndex: 2, indexWithinRow: 0 },
      { vector: [1], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    const spans = recognizeSourceRows(exemplars, [[1]], H_ONE_HEADER);
    expect(spans).toEqual([
      { start: 0, length: 1, tableRowIndex: 0, cosine: 1 },
    ]);
  });

  it("does not match an all-zero window", () => {
    const exemplars: Exemplar[] = [
      { vector: [1], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    expect(recognizeSourceRows(exemplars, [[0], [0]], H_ONE_HEADER)).toEqual(
      [],
    );
  });

  it("rejects a header row below the header cosine threshold", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0, 0], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    const partial = recognizeSourceRows(exemplars, [[1, 0, 0]], H_ONE_HEADER);
    expect(partial).toHaveLength(1);
    const cosine = cosineSimilarity([1, 0, 0], [1, 0, 1])!;
    expect(cosine).toBeLessThan(SIMILAR_HEADER_ROW_COSINE_THRESHOLD);
    expect(recognizeSourceRows(exemplars, [[1, 0, 1]], H_ONE_HEADER)).toEqual(
      [],
    );
  });

  it("accepts a data row at the lower data threshold", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 1, 1, 1, 1, 1, 0], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    const pageRowVector = [1, 1, 1, 1, 1, 0, 1];
    const cosine = cosineSimilarity([1, 1, 1, 1, 1, 1, 0], pageRowVector)!;
    expect(cosine).toBeGreaterThanOrEqual(SIMILAR_DATA_ROW_COSINE_THRESHOLD);
    const spans = recognizeSourceRows(exemplars, [pageRowVector], 0);
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({
      start: 0,
      length: 1,
      tableRowIndex: 0,
    });
    expect(spans[0]!.cosine).toBeCloseTo(cosine);
  });

  it("rejects a data row below the data cosine threshold", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0, 0], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    const cosine = cosineSimilarity([1, 0, 0], [1, 0, 1])!;
    expect(cosine).toBeLessThan(SIMILAR_DATA_ROW_COSINE_THRESHOLD);
    expect(recognizeSourceRows(exemplars, [[1, 0, 1]], 0)).toEqual([]);
  });

  it("does not fall back to data when the header wins but fails its threshold", () => {
    const exemplars: Exemplar[] = [
      { vector: [1, 0], tableRowIndex: 0, indexWithinRow: 0 },
      { vector: [0, 1], tableRowIndex: 1, indexWithinRow: 0 },
    ];
    expect(
      recognizeSourceRows(exemplars, [[0.78, 0.59]], H_ONE_HEADER),
    ).toEqual([]);
  });

  it("returns spans sorted by start index", () => {
    const exemplars: Exemplar[] = [
      { vector: [1], tableRowIndex: 0, indexWithinRow: 0 },
    ];
    const spans = recognizeSourceRows(
      exemplars,
      [[0], [1], [0], [1]],
      H_ONE_HEADER,
    );
    expect(spans.map((s) => s.start)).toEqual([1, 3]);
  });
});
