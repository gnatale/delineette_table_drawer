import { describe, expect, it } from "vitest";

import type { RecognizedSpan } from "./recognition.ts";
import {
  MAX_UNMATCHED_PAGE_ROWS,
  tableRangesFromSpans,
  type TableRangePart,
} from "./tableRanges.ts";

function span(
  start: number,
  length: number,
  tableRowIndex: number,
): RecognizedSpan {
  return { start, length, tableRowIndex };
}

function recognizedRows(parts: readonly TableRangePart[]): number[] {
  return parts
    .filter(
      (p): p is { kind: "recognized"; span: RecognizedSpan } =>
        p.kind === "recognized",
    )
    .map((p) => p.span.tableRowIndex);
}

function unmatchedIndices(parts: readonly TableRangePart[]): number[] {
  return parts
    .filter(
      (p): p is { kind: "unmatched"; pageRowIndex: number } =>
        p.kind === "unmatched",
    )
    .map((p) => p.pageRowIndex);
}

describe("tableRangesFromSpans validation", () => {
  it("throws when pageRowCount or headerPrefixLength is invalid", () => {
    expect(() => tableRangesFromSpans([], -1, 0)).toThrow(RangeError);
    expect(() => tableRangesFromSpans([], 3, -1)).toThrow(RangeError);
    expect(() => tableRangesFromSpans([], 3.5, 0)).toThrow(RangeError);
  });

  it("throws on overlapping or out-of-bounds spans", () => {
    expect(() =>
      tableRangesFromSpans([span(0, 2, 0), span(1, 1, 1)], 3, 0),
    ).toThrow(RangeError);
    expect(() => tableRangesFromSpans([span(2, 2, 0)], 3, 0)).toThrow(
      RangeError,
    );
    expect(() => tableRangesFromSpans([span(0, 0, 0)], 1, 0)).toThrow(
      RangeError,
    );
    expect(() => tableRangesFromSpans([span(0, 1, -1)], 1, 0)).toThrow(
      RangeError,
    );
  });
});

describe("tableRangesFromSpans H ≥ 1", () => {
  it("forms one range from an abutting header block when H = 2", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 1)], 5, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1]);
  });

  it("does not form a header block when a free page row sits between header rows", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(2, 1, 1)], 5, 2);
    expect(ranges).toHaveLength(0);
  });

  it("does not form a block when header row 1 is skipped", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2]);
  });

  it("does not form a block when header rows are swapped", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 1), span(1, 1, 0)], 4, 2);
    expect(ranges).toHaveLength(0);
  });

  it("starts a range on a data span without a header", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2]);
  });

  it("extends a range through later data spans", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 2), span(1, 1, 3)], 5, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3]);
  });

  it("closes an open range and starts a new one at the next header block", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2), span(1, 1, 3), span(3, 1, 0), span(4, 1, 1)],
      6,
      2,
    );
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([0, 1]);
  });

  it("treats a lone partial header as unmatched gaps between data spans", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2), span(1, 2, 0), span(3, 1, 3)],
      5,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([1, 2]);
  });

  it("forms no header block when row 1 has no span", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
  });

  it("uses H = 1 header block and splits on the next row-0 span", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(2, 1, 0), span(3, 1, 1)],
      5,
      1,
    );
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([0, 1]);
  });

  it("keeps one unmatched row between header block and data in the same range", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(3, 1, 2)],
      5,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([2]);
  });

  it("drops two unmatched rows before a header block when closing the prior range", () => {
    const ranges = tableRangesFromSpans(
      [
        span(0, 1, 0),
        span(1, 1, 1),
        span(2, 1, 2),
        span(5, 1, 0),
        span(6, 1, 1),
      ],
      8,
      2,
    );
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([0, 1]);
  });

  it("keeps a header-only range", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 1)], 3, 2);
    expect(ranges).toHaveLength(1);
    expect(ranges[0]!.parts.every((p) => p.kind === "recognized")).toBe(true);
  });

  it("finds a header block after a failed pair row 0, row 0, row 1 when H = 2", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 0), span(2, 1, 1)],
      5,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1]);
    expect(ranges[0]!.parts[0]).toMatchObject({ span: span(1, 1, 0) });
  });
});

describe("tableRangesFromSpans H = 0", () => {
  it("keeps two unmatched page rows inside one range", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(3, 1, 1)], 5, 0);
    expect(ranges).toHaveLength(1);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([1, 2]);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1]);
  });

  it("splits the range when three consecutive page rows are unmatched", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(4, 1, 1)], 6, 0);
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([1]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
    expect(unmatchedIndices(ranges[1]!.parts)).toEqual([]);
  });

  it("drops a trailing unmatched gap of two", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0)], 3, 0);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
  });

  it("drops trailing unmatched rows after the last recognized row", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 1)], 5, 0);
    expect(ranges).toHaveLength(1);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
  });

  it("treats a single data match as one range", () => {
    const ranges = tableRangesFromSpans([span(2, 1, 0)], 4, 0);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0]);
  });
});

describe("MAX_UNMATCHED_PAGE_ROWS", () => {
  it("equals 2", () => {
    expect(MAX_UNMATCHED_PAGE_ROWS).toBe(2);
  });
});
