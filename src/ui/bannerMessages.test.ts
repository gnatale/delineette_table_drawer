import { describe, expect, it } from "vitest";

import { formatProjectWarnings } from "./bannerMessages.ts";

describe("formatProjectWarnings", () => {
  it("joins up to three warnings", () => {
    expect(formatProjectWarnings(["a", "b"])).toBe("a b");
    expect(formatProjectWarnings(["a", "b", "c"])).toBe("a b c");
  });

  it("summarizes when more than three", () => {
    const message = formatProjectWarnings([
      "first",
      "second",
      "third",
      "fourth",
    ]);
    expect(message).toContain("4 warnings");
    expect(message).toContain("first");
    expect(message).toContain("1 more warning");
  });
});
