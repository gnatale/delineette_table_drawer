import { describe, expect, it } from "vitest";

import { snapHeaderBoundaryIndex } from "./headerHandleSnap.ts";

describe("snapHeaderBoundaryIndex", () => {
  const boundaries = [0, 40, 80, 120];

  it("snaps to the nearest boundary", () => {
    expect(snapHeaderBoundaryIndex(5, boundaries)).toBe(0);
    expect(snapHeaderBoundaryIndex(35, boundaries)).toBe(1);
    expect(snapHeaderBoundaryIndex(100, boundaries)).toBe(2);
  });

  it("breaks ties toward the smaller index", () => {
    expect(snapHeaderBoundaryIndex(60, boundaries)).toBe(1);
    expect(snapHeaderBoundaryIndex(50, [0, 50, 100])).toBe(1);
  });

  it("uses the top and bottom borders", () => {
    expect(snapHeaderBoundaryIndex(-10, boundaries)).toBe(0);
    expect(snapHeaderBoundaryIndex(200, boundaries)).toBe(3);
  });
});
