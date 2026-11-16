import { describe, expect, it } from "vitest";

import { median } from "./median.ts";

describe("median", () => {
  it("returns null for an empty array", () => {
    expect(median([])).toBeNull();
  });

  it("returns the middle value for odd length", () => {
    expect(median([30, 10, 20])).toBe(20);
  });

  it("returns the average of two middles for even length", () => {
    expect(median([10, 10, 20, 20])).toBe(15);
  });
});
