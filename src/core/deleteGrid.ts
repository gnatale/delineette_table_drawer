import type { EditorState } from "./types.ts";

export type DeleteGridFailure = { reason: "unknown_grid" };

export type DeleteGridResult =
  { ok: true; value: EditorState } | ({ ok: false } & DeleteGridFailure);

/** Removes one grid by id; other grids and editor fields are unchanged. */
export function deleteGrid(state: EditorState, id: string): DeleteGridResult {
  const index = state.grids.findIndex((grid) => grid.id === id);
  if (index === -1) {
    return { ok: false, reason: "unknown_grid" };
  }
  return {
    ok: true,
    value: {
      ...state,
      grids: state.grids.filter((grid) => grid.id !== id),
    },
  };
}
