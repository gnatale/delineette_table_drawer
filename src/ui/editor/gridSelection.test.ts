import { describe, expect, it } from "vitest";

import { selectionRangeFromAnchor } from "./gridSelection.ts";

describe("selectionRangeFromAnchor", () => {
  it("expands a merged anchor range toward the target cell", () => {
    expect(
      selectionRangeFromAnchor(
        "g1",
        { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 0 },
        1,
        1,
      ),
    ).toEqual({
      gridId: "g1",
      rowStart: 0,
      rowEnd: 1,
      columnStart: 0,
      columnEnd: 1,
    });
  });
});
