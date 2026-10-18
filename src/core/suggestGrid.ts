import { MIN_BOUNDARY_GAP_PT, type Rect } from "./types.ts";

export type SuggestGridFromTextFailure =
  { reason: "no_text" } | { reason: "bbox_too_small" };

export type SuggestGridFromTextResult =
  | { ok: true; colBoundaries: number[]; rowBoundaries: number[] }
  | ({ ok: false } & SuggestGridFromTextFailure);

function normalizeRect(rect: Rect): Rect {
  return {
    xMin: Math.min(rect.xMin, rect.xMax),
    xMax: Math.max(rect.xMin, rect.xMax),
    yMin: Math.min(rect.yMin, rect.yMax),
    yMax: Math.max(rect.yMin, rect.yMax),
  };
}

function assertFiniteBbox(bbox: Rect): void {
  if (
    !Number.isFinite(bbox.xMin) ||
    !Number.isFinite(bbox.xMax) ||
    !Number.isFinite(bbox.yMin) ||
    !Number.isFinite(bbox.yMax)
  ) {
    throw new RangeError("bbox must have finite coordinates");
  }
}

/** Returns true if the rectangles overlap and the overlap is strictly
 * positive (i.e. not just touching). */
function rectsOverlapPositive(a: Rect, b: Rect): boolean {
  const w = Math.min(a.xMax, b.xMax) - Math.max(a.xMin, b.xMin);
  const h = Math.min(a.yMax, b.yMax) - Math.max(a.yMin, b.yMin);
  return w > 0 && h > 0;
}

function isValidItem(rect: Rect): boolean {
  if (
    !Number.isFinite(rect.xMin) ||
    !Number.isFinite(rect.xMax) ||
    !Number.isFinite(rect.yMin) ||
    !Number.isFinite(rect.yMax)
  ) {
    return false;
  }
  return rect.xMax > rect.xMin && rect.yMax > rect.yMin;
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function unionBox(items: readonly Rect[]): Rect {
  let xMin = Number.POSITIVE_INFINITY;
  let xMax = Number.NEGATIVE_INFINITY;
  let yMin = Number.POSITIVE_INFINITY;
  let yMax = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    xMin = Math.min(xMin, item.xMin);
    xMax = Math.max(xMax, item.xMax);
    yMin = Math.min(yMin, item.yMin);
    yMax = Math.max(yMax, item.yMax);
  }
  return { xMin, xMax, yMin, yMax };
}

function anchorY(item: Rect): number {
  return (item.yMin + item.yMax) / 2;
}

/** Greedy row clusters: anchor within tolerance of the cluster’s first anchor. */
function clusterRows(items: readonly Rect[], tolerance: number): Rect[][] {
  /* Sort by vertical anchor (center y), then by xMin when anchors tie, so 
  processing order is deterministic top-to-bottom. */
  const sorted = [...items].sort(
    (a, b) => anchorY(a) - anchorY(b) || a.xMin - b.xMin,
  );
  const clusters: Rect[][] = [];
  for (const item of sorted) {
    const y = anchorY(item);
    const last = clusters[clusters.length - 1];
    if (last && y - anchorY(last[0]!) < tolerance) {
      last.push(item);
    } else {
      clusters.push([item]);
    }
  }
  return clusters;
}

/** Merges the pair of clusters at indices `index -1` and `index`
 * into a single cluster. */
function mergeClusterPair(clusters: Rect[][], index: number): Rect[][] {
  const merged = [...clusters[index - 1]!, ...clusters[index]!];
  return [
    ...clusters.slice(0, index - 1),
    merged,
    ...clusters.slice(index + 1),
  ];
}

/**
 * Builds horizontal row boundary y-coordinates from row clusters.
 * `clusters[i]` is one logical row (top → bottom);
 * `bbox` supplies the outer edges.
 * Returns `[bbox.yMin, …midpoints…, bbox.yMax]` with each
 * internal value halfway between the upper cluster’s union `yMax` and the
 * lower cluster’s union `yMin`.
 * Note that this method assumes that union boxes in different clusters
 * do not overlap vertically. If this happens, the boundary might not be placed
 * properly.
 */
function rowBoundariesFromClusters(
  clusters: readonly Rect[][],
  bbox: Rect,
): number[] {
  if (clusters.length === 0) {
    return [bbox.yMin, bbox.yMax];
  }
  const boundaries = [bbox.yMin];
  for (let i = 0; i < clusters.length - 1; i++) {
    const upper = unionBox(clusters[i]!);
    const lower = unionBox(clusters[i + 1]!);
    boundaries.push((upper.yMax + lower.yMin) / 2);
  }
  boundaries.push(bbox.yMax);
  return boundaries;
}

/**
 * Returns row boundaries where every consecutive pair is at least
 * `MIN_BOUNDARY_GAP_PT` apart. While any gap is too small, merges the two
 * row clusters on that gap (closest gap first; tie: smaller index), recomputes
 * internal midpoints, and leaves outers at `bbox.yMin` and `bbox.yMax`.
 * Does not modify the input `clusters` array.
 */
function enforceRowMinGap(clusters: Rect[][], bbox: Rect): number[] {
  let current = clusters;
  /* This loop runs until no gap is too small or only one cluster remains. 
  Each iteration removes at most one small gap by merging two clusters.*/
  for (;;) {
    const boundaries = rowBoundariesFromClusters(current, bbox);
    const k = current.length;
    let worstGap = MIN_BOUNDARY_GAP_PT;
    let worstP = -1;
    /* This loop finds the narrowest gap between boundaries less 
    than `MIN_BOUNDARY_GAP_PT` if it exists. */
    for (let p = 0; p < boundaries.length - 1; p++) {
      const gap = boundaries[p + 1]! - boundaries[p]!;
      if (gap < MIN_BOUNDARY_GAP_PT) {
        if (worstP === -1 || gap < worstGap) {
          worstGap = gap;
          worstP = p;
        }
      }
    }
    if (worstP === -1) {
      return boundaries;
    }
    if (k <= 1) {
      return boundaries;
    }
    if (worstP === 0) {
      /* worstP is 0 means that the bad gap is between bbox.yMin 
      and the first internal boundary. We must not drop the outer top edge. 
      So we merge the first two clusters instead.
      */
      current = mergeClusterPair(current, 1);
    } else if (worstP === k - 1) {
      /* worstP is k - 1 means that the bad gap is between the last internal 
      boundary and bbox.yMax. We must not drop the outer bottom edge. 
      So we merge the last two clusters instead.
      */
      current = mergeClusterPair(current, k - 1);
    } else {
      /* worstP strictly between 0 and k - 1 means that the bad gap is between 
      the boundary at index `worstP` and the boundary at index `worstP + 1`. 
      So we merge the cluster at index `worstP -1` with the cluster at index 
      `worstP`. This removes the internal boundary at index `worstP`.
      */
      current = mergeClusterPair(current, worstP);
    }
  }
}

type Interval = { start: number; end: number };

/**
 * Sorts intervals by `start` and merges any that overlap or touch
 * (`next.start <= last.end` extends `last.end`). Returns a disjoint
 * sorted list with no overlapping spans.
 */
function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) {
    return [];
  }
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [sorted[0]!];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i]!;
    const last = merged[merged.length - 1]!;
    if (cur.start <= last.end) {
      last.end = Math.max(last.end, cur.end);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

/**
 * X intervals inside `bbox` not covered by any item’s `[xMin, xMax]`.
 * Merges overlapping text spans first; drops gutters narrower than
 * `MIN_BOUNDARY_GAP_PT`.
 */
function guttersFromCoverage(items: readonly Rect[], bbox: Rect): Interval[] {
  const covered = mergeIntervals(
    items.map((item) => ({ start: item.xMin, end: item.xMax })),
  );
  const gutters: Interval[] = [];
  let cursor = bbox.xMin;
  for (const span of covered) {
    const gapStart = Math.max(cursor, bbox.xMin);
    const gapEnd = Math.min(span.start, bbox.xMax);
    if (gapEnd > gapStart) {
      /* This is to avoid adding a gutter if the gap width is zero 
      or negative. For example, a zero width gap can happen 
      when a span starts at bbox.xMin. A negative gap width can happen
      if the span starts before bbox.xMin.
      */
      gutters.push({ start: gapStart, end: gapEnd });
    }
    cursor = Math.max(cursor, span.end);
  }
  if (cursor < bbox.xMax) {
    gutters.push({ start: cursor, end: bbox.xMax });
  }
  return gutters.filter((g) => g.end - g.start >= MIN_BOUNDARY_GAP_PT);
}

function gutterCenters(gutters: Interval[]): number[] {
  return gutters.map((g) => (g.start + g.end) / 2);
}

/**
 * Builds column boundaries from gutter centers and `bbox` outers, dropping
 * internal centers until every consecutive pair is at least
 * `MIN_BOUNDARY_GAP_PT` apart (narrowest violation first). Unlike row
 * enforcement, surviving centers are not recomputed after each drop.
 */
function enforceColumnMinGap(centers: number[], bbox: Rect): number[] {
  let internals = [...centers].sort((a, b) => a - b);
  for (;;) {
    const boundaries = [bbox.xMin, ...internals, bbox.xMax];
    let worstGap = MIN_BOUNDARY_GAP_PT;
    let worstP = -1;
    for (let p = 0; p < boundaries.length - 1; p++) {
      const gap = boundaries[p + 1]! - boundaries[p]!;
      if (gap < MIN_BOUNDARY_GAP_PT) {
        if (worstP === -1 || gap < worstGap) {
          worstGap = gap;
          worstP = p;
        }
      }
    }
    if (worstP === -1) {
      return boundaries;
    }
    if (internals.length === 0) {
      return boundaries;
    }

    /* Removal of an internal center. Note that worstP is a boundary
    index. In the following, we work only with internals. Note that
    `worstP` in boundaries corresponds to `worstP - 1` in internals.
    */
    if (worstP === 0) {
      /* worstP is 0 means that the bad gap is between bbox.xMin 
      and the first internal center. We must not drop the outer left edge. 
      So we drop the first internal center.
      */
      internals = internals.slice(1);
    } else if (worstP === boundaries.length - 2) {
      /* worstP is boundaries.length - 2 means that the bad gap is between 
      the last internal center and bbox.xMax. We must not drop the outer right edge. 
      So we drop the last internal center.
      */
      internals = internals.slice(0, -1);
    } else {
      /* worstP strictly between 0 and boundaries.length - 2 means that 
      the bad gap is between the internal center at index `worstP - 1` and 
      the internal center at index `worstP`. 
      So we drop the internal center at index `worstP - 1`.
      */
      internals = internals.filter((_, i) => i !== worstP - 1);
    }
  }
}

/**
 * Suggests row and column boundaries from text boxes clipped to a table bbox.
 * Returns failure when no text intersects the bbox or the bbox is too narrow
 * for `MIN_BOUNDARY_GAP_PT`. Does not assign grid id or `removedSegments`.
 */
export function suggestGridFromText(
  items: readonly Rect[],
  bbox: Rect,
): SuggestGridFromTextResult {
  assertFiniteBbox(bbox);
  const table = normalizeRect(bbox);
  const width = table.xMax - table.xMin;
  const height = table.yMax - table.yMin;
  if (width < MIN_BOUNDARY_GAP_PT || height < MIN_BOUNDARY_GAP_PT) {
    return { ok: false, reason: "bbox_too_small" };
  }

  const clipped: Rect[] = [];
  for (const item of items) {
    if (!isValidItem(item)) {
      continue;
    }
    if (rectsOverlapPositive(item, table)) {
      clipped.push(item);
    }
  }
  if (clipped.length === 0) {
    return { ok: false, reason: "no_text" };
  }

  const heights = clipped.map((item) => item.yMax - item.yMin);
  const rowTolerance = Math.max(2, 0.35 * median(heights));
  const rowClusters = clusterRows(clipped, rowTolerance);
  const rowBoundaries = enforceRowMinGap(rowClusters, table);

  const gutters = guttersFromCoverage(clipped, table);
  const colBoundaries = enforceColumnMinGap(gutterCenters(gutters), table);

  return { ok: true, colBoundaries, rowBoundaries };
}
