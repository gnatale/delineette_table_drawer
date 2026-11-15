import { segmentRefsEqual } from "./validations.ts";
import type { EditorState, Grid, GridStyle } from "./types.ts";

/**
 * Undo history for the grid editor ({@link History}).
 *
 * **Gesture** (undo terminology): a continuous edit—typically a pointer drag—that
 * may update {@link History.present} many times while it is in progress but must
 * record **one** undo step when it completes. Call {@link replacePresent} for
 * each live update and {@link finishGesture} once at the end (baseline → final
 * present). Move grid and drag boundary use this in the UI; discrete actions
 * (toggle segment, split/remove span, keyboard nudge, create grid on release)
 * call {@link commit} once instead. See §6.10 in `docs/OVERALL_DESIGN.md`.
 */

/** Undo stack depth; older snapshots are dropped on commit. */
export const HISTORY_CAP = 100;

export type History = {
  past: EditorState[];
  present: EditorState;
};

export type SetStyleFailure =
  { reason: "invalid_stroke_width" } | { reason: "empty_stroke_color" };

export type SetStyleResult =
  { ok: true; value: EditorState } | ({ ok: false } & SetStyleFailure);

function boundariesEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function removedSegmentsEqual(
  a: Grid["removedSegments"],
  b: Grid["removedSegments"],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (!segmentRefsEqual(a[i], b[i])) {
      return false;
    }
  }
  return true;
}

function rowCategoriesEqual(
  a: Grid["rowCategories"],
  b: Grid["rowCategories"],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    const rowA = a[i];
    const rowB = b[i];
    if (rowA.length !== rowB.length) {
      return false;
    }
    for (let j = 0; j < rowA.length; j++) {
      if (rowA[j] !== rowB[j]) {
        return false;
      }
    }
  }
  return true;
}

function gridsEqual(a: Grid, b: Grid): boolean {
  if (
    a.id !== b.id ||
    a.pageIndex !== b.pageIndex ||
    !boundariesEqual(a.colBoundaries, b.colBoundaries) ||
    !boundariesEqual(a.rowBoundaries, b.rowBoundaries)
  ) {
    return false;
  }
  if (!rowCategoriesEqual(a.rowCategories, b.rowCategories)) {
    return false;
  }
  return removedSegmentsEqual(a.removedSegments, b.removedSegments);
}

/** Deep equality for undo no-op detection and snapshot comparison. */
export function editorStatesEqual(a: EditorState, b: EditorState): boolean {
  if (a.grids.length !== b.grids.length) {
    return false;
  }
  for (let i = 0; i < a.grids.length; i++) {
    if (!gridsEqual(a.grids[i], b.grids[i])) {
      return false;
    }
  }
  if (a.pageRotationOffsets.length !== b.pageRotationOffsets.length) {
    return false;
  }
  for (let i = 0; i < a.pageRotationOffsets.length; i++) {
    if (a.pageRotationOffsets[i] !== b.pageRotationOffsets[i]) {
      return false;
    }
  }
  return (
    a.style.strokeColor === b.style.strokeColor &&
    a.style.strokeWidth === b.style.strokeWidth
  );
}

/** Pushes `present` onto `past` and sets `present` to `next`. No-op when unchanged. */
export function commit(history: History, next: EditorState): History {
  if (editorStatesEqual(history.present, next)) {
    return history;
  }
  let past = [...history.past, history.present];
  if (past.length > HISTORY_CAP) {
    past = past.slice(past.length - HISTORY_CAP);
  }
  return { past, present: next };
}

/** Updates `present` during a live gesture without recording undo steps. No-op when unchanged. */
export function replacePresent(history: History, next: EditorState): History {
  if (editorStatesEqual(history.present, next)) {
    return history;
  }
  return { past: history.past, present: next };
}

/** Ends a pointer gesture: one undo step from `baseline` (state at gesture start) to
 * `history.present` (updated live via `replacePresent` during the drag). No-op when
 * the drag did not change the snapshot (`editorStatesEqual(baseline, present)`). */
export function finishGesture(
  history: History,
  baseline: EditorState,
): History {
  if (editorStatesEqual(baseline, history.present)) {
    return history;
  }
  return commit({ past: history.past, present: baseline }, history.present);
}

/** Restores the most recent snapshot. Empty `past` returns the same history. */
export function undo(history: History): History {
  if (history.past.length === 0) {
    return history;
  }
  const past = [...history.past];
  const present = past.pop()!;
  return { past, present };
}

/** Replaces global line style. Fails when width is not a positive finite number or color is empty. */
export function setStyle(state: EditorState, style: GridStyle): SetStyleResult {
  if (style.strokeColor.length === 0) {
    return { ok: false, reason: "empty_stroke_color" };
  }
  if (!Number.isFinite(style.strokeWidth) || style.strokeWidth <= 0) {
    return { ok: false, reason: "invalid_stroke_width" };
  }
  if (
    state.style.strokeColor === style.strokeColor &&
    state.style.strokeWidth === style.strokeWidth
  ) {
    return { ok: true, value: state };
  }
  return {
    ok: true,
    value: {
      ...state,
      style: {
        strokeColor: style.strokeColor,
        strokeWidth: style.strokeWidth,
      },
    },
  };
}
