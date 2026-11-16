import { MIN_BOUNDARY_GAP_PT } from "../types.ts";

export const OUTER_BORDER_PAD_PT = 4;

export type SpanTooShort = {
  reason: "span_too_short";
  top: number;
  bottom: number;
  rowCount: number;
  minSpan: number;
};

export type RowBoundariesResult =
  { ok: true; boundaries: number[] } | ({ ok: false } & SpanTooShort);

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi);
}

/**
 * Builds horizontal boundaries for folded rows: 4 pt padded outers clamped to
 * the page, midpoint internals with minimum gap repair. Returns span_too_short
 * when the clamped outer span is shorter than rowCount times MIN_BOUNDARY_GAP_PT.
 * Throws when viewHeight is not finite or is negative, or when rows is empty.
 */
export function rowBoundariesForFoldedRows(
  rows: readonly { textTop: number; textBottom: number }[],
  viewHeight: number,
): RowBoundariesResult {
  if (!Number.isFinite(viewHeight) || viewHeight < 0) {
    throw new RangeError("viewHeight must be a finite non-negative number");
  }
  if (rows.length === 0) {
    throw new RangeError("rows must not be empty");
  }

  const R = rows.length;
  const first = rows[0]!;
  const last = rows[R - 1]!;
  const unclampedTop = first.textTop - OUTER_BORDER_PAD_PT;
  const unclampedBottom = last.textBottom + OUTER_BORDER_PAD_PT;
  const top = clamp(unclampedTop, 0, viewHeight);
  const bottom = clamp(unclampedBottom, 0, viewHeight);
  const minSpan = R * MIN_BOUNDARY_GAP_PT;
  const span = bottom - top;

  if (span < minSpan) {
    return {
      ok: false,
      reason: "span_too_short",
      top,
      bottom,
      rowCount: R,
      minSpan,
    };
  }

  const boundaries: number[] = [top];
  if (R === 1) {
    boundaries.push(bottom);
    return { ok: true, boundaries };
  }

  for (let i = 1; i < R; i++) {
    const midpoint = (rows[i - 1]!.textBottom + rows[i]!.textTop) / 2;
    const lo = boundaries[i - 1]! + MIN_BOUNDARY_GAP_PT;
    const hi = bottom - (R - i) * MIN_BOUNDARY_GAP_PT;
    boundaries.push(clamp(midpoint, lo, hi));
  }
  boundaries.push(bottom);
  return { ok: true, boundaries };
}
