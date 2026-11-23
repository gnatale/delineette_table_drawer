import { describe, expect, it } from "vitest";

import { DEFAULT_GRID_STYLE } from "../core/index.ts";
import type { EditorState } from "../core/types.ts";
import { rotationBannerMessage } from "./rotationBannerMessage.ts";

function state(overrides: Partial<EditorState> = {}): EditorState {
  return {
    grids: [],
    pageRotationOffsets: [0, 0],
    style: DEFAULT_GRID_STYLE,
    ...overrides,
  };
}

describe("rotationBannerMessage", () => {
  it("returns null when offsets are unchanged", () => {
    const before = state();
    expect(rotationBannerMessage(before, before)).toBeNull();
  });

  it("mentions grid removal when grids existed on rotated pages", () => {
    const before = state({
      grids: [
        {
          id: "g1",
          pageIndex: 0,
          colBoundaries: [0, 100],
          rowBoundaries: [0, 100],
          rowCategories: [[]],
          removedSegments: [],
        },
      ],
    });
    const after = state({
      pageRotationOffsets: [90, 0],
    });
    const message = rotationBannerMessage(before, after);
    expect(message).toMatch(/Grids on 1 page were removed/);
    expect(message).toMatch(/Undo restores them/);
  });
});
