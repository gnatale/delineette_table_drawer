import {
  segmentRefsEqual,
  validateSegmentRef,
  type SegmentRefValidationFailure,
} from "./validations.ts";
import type { Grid, SegmentRef } from "./types.ts";

export type SegmentToggleFailure = {
  reason: "segment_out_of_range";
  details: SegmentRefValidationFailure;
};

export type RemoveSegmentResult =
  { ok: true; value: Grid } | ({ ok: false } & SegmentToggleFailure);

export type RestoreSegmentFailure =
  SegmentToggleFailure | { reason: "segment_not_removed" };

export type RestoreSegmentResult =
  { ok: true; value: Grid } | ({ ok: false } & RestoreSegmentFailure);

export type ToggleSegmentResult = RemoveSegmentResult | RestoreSegmentResult;

function segmentIsRemoved(grid: Grid, ref: SegmentRef): boolean {
  return grid.removedSegments.some((removed) => segmentRefsEqual(removed, ref));
}

/** Marks a segment removed; duplicate removals leave the grid unchanged. */
export function removeSegment(
  grid: Grid,
  ref: SegmentRef,
): RemoveSegmentResult {
  const range = validateSegmentRef(grid, ref);
  if (!range.ok) {
    return {
      ok: false,
      reason: "segment_out_of_range",
      details: range,
    };
  }
  if (segmentIsRemoved(grid, ref)) {
    return { ok: true, value: grid };
  }
  return {
    ok: true,
    value: {
      ...grid,
      removedSegments: [...grid.removedSegments, ref],
    },
  };
}

/** Clears a removal; fails when the ref was not removed or is out of range. */
export function restoreSegment(
  grid: Grid,
  ref: SegmentRef,
): RestoreSegmentResult {
  const range = validateSegmentRef(grid, ref);
  if (!range.ok) {
    return {
      ok: false,
      reason: "segment_out_of_range",
      details: range,
    };
  }
  if (!segmentIsRemoved(grid, ref)) {
    return { ok: false, reason: "segment_not_removed" };
  }
  return {
    ok: true,
    value: {
      ...grid,
      removedSegments: grid.removedSegments.filter(
        (removed) => !segmentRefsEqual(removed, ref),
      ),
    },
  };
}

/** Removes a drawable segment or restores one that is already removed. */
export function toggleSegment(
  grid: Grid,
  ref: SegmentRef,
): ToggleSegmentResult {
  if (segmentIsRemoved(grid, ref)) {
    return restoreSegment(grid, ref);
  }
  return removeSegment(grid, ref);
}
