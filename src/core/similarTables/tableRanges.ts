import type { RecognizedSpan } from "./recognition.ts";

export const MAX_UNMATCHED_PAGE_ROWS = 2;
export const MIN_DATA_ROWS_TO_START_RANGE = 2;
export const DATA_RANGE_START_COSINE_THRESHOLD = 0.85;

export type TableRangePart =
  | { kind: "recognized"; span: RecognizedSpan }
  | { kind: "unmatched"; pageRowIndex: number };

export type TableRange = { parts: readonly TableRangePart[] };

/**
 * Spans are recognition hits; chunks classify
 * them for the scan: a valid header prefix is one `headerBlock`, body hits are
 * `data`, and gaps or orphan header hits are single-page `unmatched`
 */
type Chunk =
  | { kind: "headerBlock"; spans: readonly RecognizedSpan[] }
  | { kind: "data"; span: RecognizedSpan }
  | { kind: "unmatched"; pageRowIndex: number };

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function validateSpans(
  spans: readonly RecognizedSpan[],
  pageRowCount: number,
): RecognizedSpan[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  for (const span of sorted) {
    if (!Number.isInteger(span.tableRowIndex) || span.tableRowIndex < 0) {
      throw new RangeError("tableRowIndex must be a non-negative integer");
    }
    if (!Number.isInteger(span.length) || span.length < 1) {
      throw new RangeError("span length must be a positive integer");
    }
    if (span.start < 0 || span.start + span.length > pageRowCount) {
      throw new RangeError("span lies outside page row range");
    }
  }
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    if (curr.start < prev.start + prev.length) {
      throw new RangeError("spans must not overlap");
    }
  }
  return sorted;
}

function chunkStart(chunk: Chunk): number {
  switch (chunk.kind) {
    case "headerBlock":
      return chunk.spans[0]!.start;
    case "data":
      return chunk.span.start;
    case "unmatched":
      return chunk.pageRowIndex;
  }
}

/** True when spans at `startIndex` are rows `0 .. H - 1` abutting on the page. */
function tryHeaderBlockAt(
  spans: readonly RecognizedSpan[],
  startIndex: number,
  headerPrefixLength: number,
): readonly RecognizedSpan[] | null {
  if (headerPrefixLength < 1) {
    return null;
  }
  if (spans[startIndex]?.tableRowIndex !== 0) {
    return null;
  }
  if (startIndex + headerPrefixLength > spans.length) {
    return null;
  }
  const block: RecognizedSpan[] = [];
  for (let k = 0; k < headerPrefixLength; k++) {
    const span = spans[startIndex + k]!;
    if (span.tableRowIndex !== k) {
      return null;
    }
    if (k > 0 && span.start !== block[k - 1]!.start + block[k - 1]!.length) {
      return null;
    }
    block.push(span);
  }
  return block;
}

function buildChunks(
  spans: readonly RecognizedSpan[],
  pageRowCount: number,
  headerPrefixLength: number,
): Chunk[] {
  const chunks: Chunk[] = [];
  const covered = new Array<boolean>(pageRowCount).fill(false);

  for (const span of spans) {
    for (let j = 0; j < span.length; j++) {
      covered[span.start + j] = true;
    }
  }

  let spanIndex = 0;
  while (spanIndex < spans.length) {
    const block = tryHeaderBlockAt(spans, spanIndex, headerPrefixLength);
    if (block) {
      chunks.push({ kind: "headerBlock", spans: block });
      spanIndex += headerPrefixLength;
      continue;
    }
    const span = spans[spanIndex]!;
    if (headerPrefixLength >= 1 && span.tableRowIndex < headerPrefixLength) {
      for (let j = 0; j < span.length; j++) {
        chunks.push({ kind: "unmatched", pageRowIndex: span.start + j });
      }
    } else {
      chunks.push({ kind: "data", span });
    }
    spanIndex++;
  }

  for (let i = 0; i < pageRowCount; i++) {
    if (!covered[i]) {
      chunks.push({ kind: "unmatched", pageRowIndex: i });
    }
  }

  chunks.sort((a, b) => chunkStart(a) - chunkStart(b));
  return chunks;
}

function rangeIsValid(parts: readonly TableRangePart[]): boolean {
  if (parts.length === 0) {
    return false;
  }
  if (!parts.some((p) => p.kind === "recognized")) {
    return false;
  }
  if (
    parts[0]!.kind !== "recognized" ||
    parts[parts.length - 1]!.kind !== "recognized"
  ) {
    return false;
  }
  return true;
}

function spanAbuts(prev: RecognizedSpan, next: RecognizedSpan): boolean {
  return next.start === prev.start + prev.length;
}

/** Last two abutting starters both at or above the data range-start cosine gate. */
function qualifyingDataStartPair(
  dataStarter: readonly RecognizedSpan[],
): readonly [RecognizedSpan, RecognizedSpan] | null {
  if (dataStarter.length < MIN_DATA_ROWS_TO_START_RANGE) {
    return null;
  }
  const a = dataStarter[dataStarter.length - 2]!;
  const b = dataStarter[dataStarter.length - 1]!;
  if (!spanAbuts(a, b)) {
    return null;
  }
  if (
    a.cosine < DATA_RANGE_START_COSINE_THRESHOLD ||
    b.cosine < DATA_RANGE_START_COSINE_THRESHOLD
  ) {
    return null;
  }
  return [a, b];
}

function scanChunks(chunks: readonly Chunk[]): TableRange[] {
  const ranges: TableRange[] = [];
  let parts: TableRangePart[] = [];
  let pending: number[] = [];
  let open = false;
  let dataStarter: RecognizedSpan[] = [];

  const clearDataStarter = () => {
    dataStarter = [];
  };

  const openOnDataPair = (pair: readonly RecognizedSpan[]) => {
    parts = pair.map((span) => ({
      kind: "recognized" as const,
      span,
    }));
    clearDataStarter();
    open = true;
    pending = [];
  };

  const closeAndEmit = () => {
    pending = [];
    if (rangeIsValid(parts)) {
      ranges.push({ parts: [...parts] });
    }
    parts = [];
    open = false;
  };

  for (const chunk of chunks) {
    if (chunk.kind === "headerBlock") {
      clearDataStarter();
      if (open) {
        closeAndEmit();
      }
      parts = chunk.spans.map((span) => ({
        kind: "recognized" as const,
        span,
      }));
      open = true;
      continue;
    }

    if (chunk.kind === "data") {
      if (!open) {
        const span = chunk.span;
        if (
          dataStarter.length > 0 &&
          !spanAbuts(dataStarter[dataStarter.length - 1]!, span)
        ) {
          clearDataStarter();
        }
        dataStarter.push(span);
        const pair = qualifyingDataStartPair(dataStarter);
        if (pair) {
          openOnDataPair(pair);
        }
      } else {
        for (const pageRowIndex of pending) {
          parts.push({ kind: "unmatched", pageRowIndex });
        }
        pending = [];
        parts.push({ kind: "recognized", span: chunk.span });
      }
      continue;
    }

    if (!open) {
      clearDataStarter();
      continue;
    }
    pending.push(chunk.pageRowIndex);
    if (pending.length > MAX_UNMATCHED_PAGE_ROWS) {
      closeAndEmit();
    }
  }

  if (open) {
    pending = [];
    if (rangeIsValid(parts)) {
      ranges.push({ parts: [...parts] });
    }
  }

  return ranges;
}

/**
 * Groups recognized spans into candidate table ranges. Header blocks are
 * consecutive matches for source rows `0 .. H - 1` and may start a range alone.
 * Without a header block, two abutting recognized data spans whose match
 * cosine is at least `DATA_RANGE_START_COSINE_THRESHOLD` open a range (only
 * those two spans seed the range). At most
 * `MAX_UNMATCHED_PAGE_ROWS` unmatched page rows may sit between recognized
 * rows inside an open range.
 */
export function tableRangesFromSpans(
  spans: readonly RecognizedSpan[],
  pageRowCount: number,
  headerPrefixLength: number,
): TableRange[] {
  assertNonNegativeInteger("pageRowCount", pageRowCount);
  assertNonNegativeInteger("headerPrefixLength", headerPrefixLength);

  const sorted = validateSpans(spans, pageRowCount);
  const chunks = buildChunks(sorted, pageRowCount, headerPrefixLength);
  return scanChunks(chunks);
}
