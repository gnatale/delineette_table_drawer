import { describe, expect, it } from "vitest";

import {
  commit,
  editorStatesEqual,
  finishGesture,
  HISTORY_CAP,
  replacePresent,
  setStyle,
  undo,
  type History,
} from "./history.ts";
import { rotatePages } from "./rotatePages.ts";
import { defaultRowCategories } from "./rowCategories.ts";
import { DEFAULT_GRID_STYLE, type EditorState, type Grid } from "./types.ts";

function grid(id: string, pageIndex = 0): Grid {
  return {
    id,
    pageIndex,
    colBoundaries: [0, 50],
    rowBoundaries: [0, 40],
    rowCategories: defaultRowCategories(1),
    removedSegments: [],
  };
}

function state(
  grids: Grid[],
  pageRotationOffsets: EditorState["pageRotationOffsets"] = [0],
  style: EditorState["style"] = DEFAULT_GRID_STYLE,
): EditorState {
  return { grids, pageRotationOffsets, style };
}

function history(present: EditorState, past: EditorState[] = []): History {
  return { past, present };
}

describe("editorStatesEqual", () => {
  it("matches equal snapshots including style and offsets", () => {
    const a = state([grid("a")], [90, 180], {
      strokeColor: "#ff0000",
      strokeWidth: 1,
    });
    expect(editorStatesEqual(a, { ...a })).toBe(true);
  });

  it("distinguishes different style", () => {
    const base = state([], [0]);
    expect(
      editorStatesEqual(base, {
        ...base,
        style: { strokeColor: "#000000", strokeWidth: 2 },
      }),
    ).toBe(false);
  });

  it("distinguishes rowCategories on the same grid", () => {
    const base = state([grid("a")]);
    const relabeled: Grid = {
      ...grid("a"),
      rowCategories: [["data"]],
    };
    expect(editorStatesEqual(base, state([relabeled]))).toBe(false);
  });
});

describe("commit", () => {
  it("records a step when only rowCategories changes", () => {
    const present = state([grid("a")]);
    const h = history(present);
    const next = state([{ ...grid("a"), rowCategories: [["data"]] }]);
    const committed = commit(h, next);
    expect(committed.past).toHaveLength(1);
    expect(committed.present).toBe(next);
  });

  it("returns the same history when next equals present", () => {
    const present = state([grid("a")]);
    const h = history(present);
    const next = state([grid("a")]);
    expect(commit(h, next)).toBe(h);
    expect(h.past).toHaveLength(0);
  });

  it("does not grow past on a no-op rotation commit", () => {
    const present = state([grid("keep", 0)], [0]);
    const h = history(present);
    const rotated = rotatePages(
      present,
      [{ pageIndex: 0, pdfRotate: 270 }],
      "reset",
    );
    expect(rotated).toBe(present);
    expect(commit(h, rotated)).toBe(h);
  });

  it("pushes present onto past", () => {
    const s0 = state([grid("a")]);
    const s1 = state([grid("b")]);
    const after = commit(history(s0), s1);
    expect(after.present).toBe(s1);
    expect(after.past).toEqual([s0]);
  });

  it("drops the oldest snapshot after HISTORY_CAP commits", () => {
    let h = history(state([], [0]));
    for (let i = 1; i <= HISTORY_CAP + 2; i++) {
      h = commit(h, state([grid(`g${i}`)], [0]));
    }
    expect(h.past).toHaveLength(HISTORY_CAP);
    expect(h.present.grids).toEqual([grid(`g${HISTORY_CAP + 2}`)]);
    expect(h.past[0].grids).toEqual([grid("g2")]);
    expect(h.past[HISTORY_CAP - 1].grids).toEqual([
      grid(`g${HISTORY_CAP + 1}`),
    ]);

    for (let i = 0; i < HISTORY_CAP; i++) {
      h = undo(h);
    }
    expect(h.present.grids).toEqual([grid("g2")]);
    expect(h.past).toHaveLength(0);
  });
});

describe("replacePresent", () => {
  it("updates present without growing past", () => {
    const s0 = state([grid("a")]);
    const s1 = state([grid("b")]);
    const past = [state([grid("old")])];
    const h = history(s0, past);
    const after = replacePresent(h, s1);
    expect(after.present).toBe(s1);
    expect(after.past).toBe(past);
    expect(after.past).toHaveLength(1);
    expect(h.present).toBe(s0);
  });

  it("returns the same history when next equals present", () => {
    const present = state([grid("a")]);
    const h = history(present, [state([grid("x")])]);
    expect(replacePresent(h, state([grid("a")]))).toBe(h);
  });
});

describe("finishGesture", () => {
  it("pushes one snapshot from baseline to current present", () => {
    const baseline = state([grid("a")]);
    const dragged = state([{ ...grid("a"), colBoundaries: [5, 55] }]);
    let h = history(baseline);
    h = replacePresent(h, dragged);
    expect(h.past).toHaveLength(0);

    h = finishGesture(h, baseline);
    expect(h.past).toEqual([baseline]);
    expect(h.present).toBe(dragged);
  });

  it("is a no-op when baseline equals present after an unchanged drag", () => {
    const baseline = state([grid("a")]);
    let h = history(baseline);
    h = replacePresent(h, baseline);
    expect(finishGesture(h, baseline)).toBe(h);
    expect(h.past).toHaveLength(0);
  });

  it("respects HISTORY_CAP when finishing a gesture", () => {
    let h = history(state([], [0]));
    for (let i = 1; i <= HISTORY_CAP + 1; i++) {
      h = commit(h, state([grid(`g${i}`)], [0]));
    }
    expect(h.past).toHaveLength(HISTORY_CAP);

    const baseline = h.present;
    const dragged = state([grid("dragged")]);
    h = replacePresent(h, dragged);
    h = finishGesture(h, baseline);
    expect(h.past).toHaveLength(HISTORY_CAP);
    expect(h.past[0].grids).toEqual([grid("g2")]);
    expect(h.present).toBe(dragged);
  });
});

describe("undo", () => {
  it("restores grids, offsets, and style together", () => {
    const s0 = state([grid("a")], [0], DEFAULT_GRID_STYLE);
    const s1 = state([grid("b"), grid("c")], [90], {
      strokeColor: "#112233",
      strokeWidth: 2,
    });
    const s2 = state([], [180], {
      strokeColor: "#445566",
      strokeWidth: 3,
    });
    let h = history(s0);
    h = commit(h, s1);
    h = commit(h, s2);

    h = undo(h);
    expect(h.present).toEqual(s1);

    h = undo(h);
    expect(h.present).toEqual(s0);
    expect(h.past).toHaveLength(0);
  });

  it("is a no-op when past is empty", () => {
    const h = history(state([grid("a")]));
    expect(undo(h)).toBe(h);
  });
});

describe("setStyle", () => {
  it("updates style on success", () => {
    const before = state([]);
    const result = setStyle(before, {
      strokeColor: "#abcdef",
      strokeWidth: 1.25,
    });
    expect(result).toEqual({
      ok: true,
      value: {
        ...before,
        style: { strokeColor: "#abcdef", strokeWidth: 1.25 },
      },
    });
  });

  it("returns the same state when style is unchanged", () => {
    const before = state([], [0], {
      strokeColor: "#111111",
      strokeWidth: 2,
    });
    const result = setStyle(before, {
      strokeColor: "#111111",
      strokeWidth: 2,
    });
    expect(result).toEqual({ ok: true, value: before });
  });

  it("rejects non-positive or non-finite width", () => {
    const before = state([]);
    expect(setStyle(before, { strokeColor: "#000", strokeWidth: 0 })).toEqual({
      ok: false,
      reason: "invalid_stroke_width",
    });
    expect(setStyle(before, { strokeColor: "#000", strokeWidth: -1 })).toEqual({
      ok: false,
      reason: "invalid_stroke_width",
    });
    expect(
      setStyle(before, { strokeColor: "#000", strokeWidth: Number.NaN }),
    ).toEqual({ ok: false, reason: "invalid_stroke_width" });
  });

  it("rejects empty stroke color", () => {
    expect(setStyle(state([]), { strokeColor: "", strokeWidth: 1 })).toEqual({
      ok: false,
      reason: "empty_stroke_color",
    });
  });
});
