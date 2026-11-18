import { describe, expect, it } from "vitest";

import type { RecognizedSpan } from "./recognition.ts";
import {
  DATA_RANGE_START_COSINE_THRESHOLD,
  MAX_UNMATCHED_PAGE_ROWS,
  MIN_DATA_ROWS_TO_START_RANGE,
  tableRangesFromSpans,
  type TableRangePart,
} from "./tableRanges.ts";

function span(
  start: number,
  length: number,
  tableRowIndex: number,
  cosine = 1,
): RecognizedSpan {
  return { start, length, tableRowIndex, cosine };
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

  it("does not open a range on a lone data row after a skipped header row", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(0);
  });

  it("does not form a block when header rows are swapped", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 1), span(1, 1, 0)], 4, 2);
    expect(ranges).toHaveLength(0);
  });

  it("does not open a range on one data span without a header", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(0);
  });

  it("does not open a range on two abutting low-confidence data spans", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2, 0.7), span(1, 1, 3, 0.7)],
      5,
      2,
    );
    expect(ranges).toHaveLength(0);
  });

  it("opens a range on two abutting high-confidence data spans without a header", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 2), span(1, 1, 3)], 5, 2);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3]);
  });

  it("extends the range when a third high-confidence data span abuts", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2), span(1, 1, 3), span(2, 1, 4)],
      6,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3, 4]);
  });

  it("extends an open data-started range through a fourth data span", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2), span(1, 1, 3), span(2, 1, 4), span(3, 1, 5)],
      7,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3, 4, 5]);
  });

  it("closes an open range and starts a new one at the next header block", () => {
    const ranges = tableRangesFromSpans(
      [
        span(0, 1, 2),
        span(1, 1, 3),
        span(2, 1, 4),
        span(3, 1, 0),
        span(4, 1, 1),
      ],
      6,
      2,
    );
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3, 4]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([0, 1]);
  });

  it("treats partial header inside an open data range as unmatched gaps", () => {
    const ranges = tableRangesFromSpans(
      [
        span(0, 1, 2),
        span(1, 1, 3),
        span(2, 1, 4),
        span(3, 2, 0),
        span(5, 1, 5),
      ],
      7,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3, 4, 5]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([3, 4]);
  });

  it("does not open a range when row 1 has no span and only one data row follows", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 2)], 4, 2);
    expect(ranges).toHaveLength(0);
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

  it("opens on the trailing high-confidence pair after a weaker data span", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2, 0.7), span(1, 1, 3), span(2, 1, 4)],
      5,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([3, 4]);
  });

  it("does not open after a gap when the abutting pair is below range-start cosine", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 2), span(2, 1, 3, 0.7), span(3, 1, 4, 0.7)],
      6,
      2,
    );
    expect(ranges).toHaveLength(0);
  });

  it("opens on the first pair then extends across a gap inside the range", () => {
    const ranges = tableRangesFromSpans(
      [
        span(0, 1, 2),
        span(1, 1, 3),
        span(3, 1, 4),
        span(4, 1, 5),
        span(5, 1, 6),
      ],
      8,
      2,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([2, 3, 4, 5, 6]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([2]);
  });
});

describe("tableRangesFromSpans H = 0", () => {
  it("does not open a range on one data match", () => {
    expect(tableRangesFromSpans([span(0, 1, 0)], 4, 0)).toHaveLength(0);
  });

  it("opens a range on two high-confidence abutting data matches", () => {
    const ranges = tableRangesFromSpans([span(0, 1, 0), span(1, 1, 1)], 4, 0);
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1]);
  });

  it("does not open on two or three abutting rows below range-start cosine", () => {
    expect(
      tableRangesFromSpans([span(0, 1, 0, 0.7), span(1, 1, 1, 0.7)], 4, 0),
    ).toHaveLength(0);
    expect(
      tableRangesFromSpans(
        [span(0, 1, 0, 0.7), span(1, 1, 1, 0.7), span(2, 1, 2, 0.7)],
        5,
        0,
      ),
    ).toHaveLength(0);
  });

  it("extends a range when a third high-confidence data span abuts", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(2, 1, 2)],
      5,
      0,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
  });

  it("keeps two unmatched page rows inside an open range", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(2, 1, 2), span(5, 1, 3)],
      8,
      0,
    );
    expect(ranges).toHaveLength(1);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([3, 4]);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2, 3]);
  });

  it("splits when three consecutive page rows are unmatched inside an open range", () => {
    const ranges = tableRangesFromSpans(
      [
        span(0, 1, 0),
        span(1, 1, 1),
        span(2, 1, 2),
        span(6, 1, 3),
        span(7, 1, 4),
        span(8, 1, 5),
      ],
      12,
      0,
    );
    expect(ranges).toHaveLength(2);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
    expect(recognizedRows(ranges[1]!.parts)).toEqual([3, 4, 5]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
    expect(unmatchedIndices(ranges[1]!.parts)).toEqual([]);
  });

  it("drops a trailing unmatched gap of two after the last recognized row", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(2, 1, 2)],
      5,
      0,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
    expect(unmatchedIndices(ranges[0]!.parts)).toEqual([]);
  });

  it("does not open another range on a lone data row after a closing gap", () => {
    const ranges = tableRangesFromSpans(
      [span(0, 1, 0), span(1, 1, 1), span(2, 1, 2), span(6, 1, 3)],
      10,
      0,
    );
    expect(ranges).toHaveLength(1);
    expect(recognizedRows(ranges[0]!.parts)).toEqual([0, 1, 2]);
  });
});

describe("range start constants", () => {
  it("exports gap and start thresholds", () => {
    expect(MAX_UNMATCHED_PAGE_ROWS).toBe(2);
    expect(MIN_DATA_ROWS_TO_START_RANGE).toBe(2);
    expect(DATA_RANGE_START_COSINE_THRESHOLD).toBe(0.85);
  });
});
