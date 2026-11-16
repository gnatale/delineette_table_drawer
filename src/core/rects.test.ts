import { describe, expect, it } from "vitest";

import { rectsOverlapPositive } from "./rects.ts";

describe("rectsOverlapPositive", () => {
  const a = { xMin: 0, xMax: 10, yMin: 0, yMax: 10 };

  it("is true for overlapping interiors", () => {
    expect(
      rectsOverlapPositive(a, { xMin: 5, xMax: 15, yMin: 5, yMax: 15 }),
    ).toBe(true);
  });

  it("is false for edge contact", () => {
    expect(
      rectsOverlapPositive(a, { xMin: 10, xMax: 20, yMin: 0, yMax: 10 }),
    ).toBe(false);
    expect(
      rectsOverlapPositive(a, { xMin: 0, xMax: 10, yMin: 10, yMax: 20 }),
    ).toBe(false);
  });

  it("is false for corner contact", () => {
    expect(
      rectsOverlapPositive(a, { xMin: 10, xMax: 20, yMin: 10, yMax: 20 }),
    ).toBe(false);
  });

  it("is false for disjoint boxes", () => {
    expect(
      rectsOverlapPositive(a, { xMin: 20, xMax: 30, yMin: 0, yMax: 10 }),
    ).toBe(false);
  });
});
