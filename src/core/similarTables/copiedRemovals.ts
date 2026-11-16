import type { SegmentRef } from "../types.ts";
import { segmentRefsEqual } from "../validations.ts";

type RowForRemovals = { sourceRowIndex: number | null };

function sourceHasHorizontalBelow(
  sourceRemoved: readonly SegmentRef[],
  p: number,
  columnIndex: number,
): boolean {
  return sourceRemoved.some(
    (ref) =>
      ref.axis === "horizontal" &&
      ref.rowIndex === p + 1 &&
      ref.columnIndex === columnIndex,
  );
}

function sourceHasHorizontalAbove(
  sourceRemoved: readonly SegmentRef[],
  q: number,
  columnIndex: number,
): boolean {
  return sourceRemoved.some(
    (ref) =>
      ref.axis === "horizontal" &&
      ref.rowIndex === q &&
      ref.columnIndex === columnIndex,
  );
}

/**
 * Copies removed segments from the source grid onto folded rows: vertical lines
 * follow the matched source row index; horizontal removals need both the upper
 * and lower neighbor source rows to have the paired source segment. Unmatched
 * rows copy no verticals and block horizontal removal on their side.
 */
export function removedSegmentsForFoldedRows(
  rows: readonly RowForRemovals[],
  sourceRemovedSegments: readonly SegmentRef[],
): SegmentRef[] {
  const out: SegmentRef[] = [];
  const R = rows.length;

  for (let i = 0; i < R; i++) {
    const s = rows[i]!.sourceRowIndex;
    if (s === null) {
      continue;
    }
    for (const ref of sourceRemovedSegments) {
      if (ref.axis === "vertical" && ref.rowIndex === s) {
        out.push({
          axis: "vertical",
          rowIndex: i,
          columnIndex: ref.columnIndex,
        });
      }
    }
  }

  for (let i = 1; i < R; i++) {
    const p = rows[i - 1]!.sourceRowIndex;
    const q = rows[i]!.sourceRowIndex;
    if (p === null || q === null) {
      continue;
    }
    const columns = new Set<number>();
    for (const ref of sourceRemovedSegments) {
      if (ref.axis === "horizontal") {
        columns.add(ref.columnIndex);
      }
    }
    for (const columnIndex of [...columns].sort((a, b) => a - b)) {
      if (
        sourceHasHorizontalBelow(sourceRemovedSegments, p, columnIndex) &&
        sourceHasHorizontalAbove(sourceRemovedSegments, q, columnIndex)
      ) {
        const next: SegmentRef = {
          axis: "horizontal",
          rowIndex: i,
          columnIndex,
        };
        if (!out.some((existing) => segmentRefsEqual(existing, next))) {
          out.push(next);
        }
      }
    }
  }

  return out;
}
