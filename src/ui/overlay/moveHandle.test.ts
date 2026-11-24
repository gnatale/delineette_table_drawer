import { describe, expect, it } from "vitest";

import { MOVE_HANDLE_GAP_PT, moveHandleTopLeft } from "./moveHandle.ts";

describe("moveHandleTopLeft", () => {
  it("places the grip up-left of the grid corner with a gap", () => {
    const handle = moveHandleTopLeft(100, 50, 8, 500, 800);
    expect(handle).toEqual({
      x: 100 - MOVE_HANDLE_GAP_PT - 8,
      y: 50 - MOVE_HANDLE_GAP_PT - 8,
      size: 8,
    });
  });

  it("clamps the grip onto the page when the outside position is negative", () => {
    const handle = moveHandleTopLeft(0, 0, 8, 200, 300);
    expect(handle.x).toBe(0);
    expect(handle.y).toBe(0);
    expect(handle.size).toBe(8);
  });
});
