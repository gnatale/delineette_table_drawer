import { describe, expect, it } from "vitest";

import { optionsPanelAlign } from "./optionsPanelAlign.ts";

describe("optionsPanelAlign", () => {
  it("aligns left when the panel fits to the right of the anchor", () => {
    expect(
      optionsPanelAlign({
        anchorLeft: 100,
        anchorWidth: 80,
        panelWidth: 200,
        viewportWidth: 800,
      }),
    ).toBe("left");
  });

  it("aligns right when left-aligned would overflow the viewport", () => {
    expect(
      optionsPanelAlign({
        anchorLeft: 700,
        anchorWidth: 80,
        panelWidth: 200,
        viewportWidth: 800,
      }),
    ).toBe("right");
  });

  it("falls back to left when neither edge fits with padding", () => {
    expect(
      optionsPanelAlign({
        anchorLeft: 0,
        anchorWidth: 50,
        panelWidth: 900,
        viewportWidth: 800,
        viewportPadding: 8,
      }),
    ).toBe("left");
  });
});
