import type { PageRow } from "./pageRows.ts";

export const SIMILAR_HEADER_ROW_COSINE_THRESHOLD = 0.85;
export const SIMILAR_DATA_ROW_COSINE_THRESHOLD = 0.6;

export type Exemplar = {
  vector: readonly number[];
  tableRowIndex: number;
  indexWithinRow: number;
};

export type RecognizedSpan = {
  start: number;
  length: number;
  tableRowIndex: number;
  cosine: number;
};

function pageRowAnchor(row: PageRow): number {
  return (row.yMin + row.yMax) / 2;
}

function isZeroVector(v: readonly number[]): boolean {
  for (const x of v) {
    if (x !== 0) {
      return false;
    }
  }
  return true;
}

/**
 * Maps a page-row anchor to a table row index (§8), or `null` when the anchor
 * lies outside the grid. Internal boundaries belong to the lower row; the last
 * row also includes the bottom border.
 */
function tableRowForAnchor(
  anchor: number,
  rowBoundaries: readonly number[],
): number | null {
  const rowCount = rowBoundaries.length - 1;
  const top = rowBoundaries[0]!;
  const bottom = rowBoundaries[rowCount]!;
  if (anchor < top || anchor > bottom) {
    return null;
  }
  for (let r = 0; r < rowCount - 1; r++) {
    const lo = rowBoundaries[r]!;
    const hi = rowBoundaries[r + 1]!;
    if (anchor >= lo && anchor < hi) {
      return r;
    }
  }
  const lastStart = rowBoundaries[rowCount - 1]!;
  if (anchor >= lastStart && anchor <= bottom) {
    return rowCount - 1;
  }
  return null;
}

function joinVectors(vectors: readonly (readonly number[])[]): number[] {
  const out: number[] = [];
  for (const v of vectors) {
    for (const x of v) {
      out.push(x);
    }
  }
  return out;
}

function assertSameVectorLength(
  a: readonly number[],
  b: readonly number[],
): void {
  if (a.length !== b.length) {
    throw new RangeError("joined vectors must have equal length");
  }
}

function dotProduct(a: readonly number[], b: readonly number[]): number {
  assertSameVectorLength(a, b);
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i]! * b[i]!;
  }
  return sum;
}

function euclideanNorm(v: readonly number[]): number {
  let sumSq = 0;
  for (const x of v) {
    sumSq += x * x;
  }
  return Math.sqrt(sumSq);
}

/** Dot product divided by the product of Euclidean norms; `null` when either norm is 0. */
export function cosineSimilarity(
  a: readonly number[],
  b: readonly number[],
): number | null {
  const normA = euclideanNorm(a);
  const normB = euclideanNorm(b);
  if (normA === 0 || normB === 0) {
    return null;
  }
  return dotProduct(a, b) / (normA * normB);
}

/**
 * Builds exemplars from source page rows and encodings. Zero vectors are
 * dropped and do not count toward `N(s)`. Throws when `vectors.length` differs
 * from `pageRows.length` or `rowBoundaries.length < 2`.
 */
export function exemplarsFromPageRows(
  pageRows: readonly PageRow[],
  vectors: readonly (readonly number[])[],
  rowBoundaries: readonly number[],
): Exemplar[] {
  if (rowBoundaries.length < 2) {
    throw new RangeError("rowBoundaries must have at least two entries");
  }
  if (vectors.length !== pageRows.length) {
    throw new RangeError("vectors.length must equal pageRows.length");
  }

  const exemplars: Exemplar[] = [];
  const nextIndexWithinRow = new Map<number, number>();

  for (let i = 0; i < pageRows.length; i++) {
    const row = pageRows[i]!;
    const vector = vectors[i]!;
    const tableRowIndex = tableRowForAnchor(pageRowAnchor(row), rowBoundaries);
    if (tableRowIndex === null) {
      continue;
    }
    if (isZeroVector(vector)) {
      continue;
    }
    const indexWithinRow = nextIndexWithinRow.get(tableRowIndex) ?? 0;
    nextIndexWithinRow.set(tableRowIndex, indexWithinRow + 1);
    exemplars.push({ vector, tableRowIndex, indexWithinRow });
  }

  return exemplars;
}

type SourceRowModel = {
  tableRowIndex: number;
  joined: readonly number[];
  exemplarCount: number;
};

function buildSourceRows(exemplars: readonly Exemplar[]): SourceRowModel[] {
  const groups = new Map<number, Exemplar[]>();
  for (const e of exemplars) {
    let list = groups.get(e.tableRowIndex);
    if (!list) {
      list = [];
      groups.set(e.tableRowIndex, list);
    }
    list.push(e);
  }

  const rows: SourceRowModel[] = [];
  for (const [tableRowIndex, group] of groups) {
    group.sort((a, b) => a.indexWithinRow - b.indexWithinRow);
    rows.push({
      tableRowIndex,
      joined: joinVectors(group.map((e) => e.vector)),
      exemplarCount: group.length,
    });
  }

  return rows;
}

function windowIsTaken(
  taken: readonly boolean[],
  start: number,
  length: number,
): boolean {
  for (let j = 0; j < length; j++) {
    if (taken[start + j]!) {
      return true;
    }
  }
  return false;
}

function markAsTaken(taken: boolean[], start: number, length: number): void {
  for (let j = 0; j < length; j++) {
    taken[start + j] = true;
  }
}

/**
 * Labels target page rows with source table rows: longest exemplar count
 * first, sliding window. Highest cosine wins among same-length source rows
 * (ties: smaller tableRowIndex); that winner must clear a row-type cutoff
 * (header ≥ 0.85, data ≥ 0.6). Unmatched page rows omit a span. Throws when
 * any page vector length differs from an exemplar vector.
 */
export function recognizeSourceRows(
  exemplars: readonly Exemplar[],
  pageVectors: readonly (readonly number[])[],
  headerPrefixLength: number,
): RecognizedSpan[] {
  if (exemplars.length > 0) {
    const vectorLength = exemplars[0]!.vector.length;
    for (const e of exemplars) {
      if (e.vector.length !== vectorLength) {
        throw new RangeError("exemplar vectors must have equal length");
      }
    }
    for (const v of pageVectors) {
      if (v.length !== vectorLength) {
        throw new RangeError("page vectors must match exemplar vector length");
      }
    }
  }

  const sourceRows = buildSourceRows(exemplars);
  const maxN = sourceRows.reduce(
    (max, row) => Math.max(max, row.exemplarCount),
    0,
  );

  const taken = new Array<boolean>(pageVectors.length).fill(false);
  const spans: RecognizedSpan[] = [];

  for (let n = maxN; n >= 1; n--) {
    const candidates = sourceRows
      .filter((row) => row.exemplarCount === n)
      .sort((a, b) => a.tableRowIndex - b.tableRowIndex);

    if (candidates.length === 0) {
      continue;
    }

    let i = 0;
    while (i <= pageVectors.length - n) {
      if (windowIsTaken(taken, i, n)) {
        i++;
        continue;
      }

      const windowJoined = joinVectors(pageVectors.slice(i, i + n));
      if (isZeroVector(windowJoined)) {
        i++;
        continue;
      }

      let winner: number | null = null;
      let winnerCosine = Number.NEGATIVE_INFINITY;

      for (const candidate of candidates) {
        const cosine = cosineSimilarity(windowJoined, candidate.joined);
        if (cosine === null) {
          continue;
        }
        if (cosine > winnerCosine) {
          winnerCosine = cosine;
          winner = candidate.tableRowIndex;
        }
      }

      const threshold =
        winner !== null && winner < headerPrefixLength
          ? SIMILAR_HEADER_ROW_COSINE_THRESHOLD
          : SIMILAR_DATA_ROW_COSINE_THRESHOLD;
      if (winner !== null && winnerCosine >= threshold) {
        spans.push({
          start: i,
          length: n,
          tableRowIndex: winner,
          cosine: winnerCosine,
        });
        markAsTaken(taken, i, n);
        i += n;
        continue;
      }

      i++;
    }
  }

  spans.sort((a, b) => a.start - b.start);
  return spans;
}
