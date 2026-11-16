import { describe, expect, it } from "vitest";

import type { TextRun } from "../types.ts";
import { encodePageRow, medianCharacterWidth } from "./rowVectors.ts";

function run(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  text = "x",
): TextRun {
  return { xMin, xMax, yMin, yMax, text };
}

const VIEW_W = 600;
const W = 10;

function spatial(v: number[], binCount: number): number[] {
  return v.slice(0, binCount);
}

function letterMask(v: number[], binCount: number): number[] {
  return v.slice(binCount, 2 * binCount);
}

function nonLetterMask(v: number[], binCount: number): number[] {
  return v.slice(2 * binCount, 3 * binCount);
}

describe("medianCharacterWidth", () => {
  it("returns the middle value for an odd number of samples", () => {
    const w = medianCharacterWidth([
      run(0, 30, 0, 10, "abc"),
      run(0, 50, 0, 10, "abcde"),
      run(0, 20, 0, 10, "ab"),
    ]);
    expect(w).toBe(10);
  });

  it("returns the average of two middles for an even number of samples", () => {
    const w = medianCharacterWidth([
      run(0, 10, 0, 10, "a"),
      run(0, 10, 0, 10, "b"),
      run(0, 40, 0, 10, "ab"),
      run(0, 60, 0, 10, "abc"),
    ]);
    expect(w).toBe(15);
  });

  it("returns null when no run has usable width", () => {
    expect(medianCharacterWidth([])).toBeNull();
    expect(medianCharacterWidth([run(0, 50, 0, 10, "")])).toBeNull();
    expect(medianCharacterWidth([run(5, 5, 0, 10, "x")])).toBeNull();
  });

  it("includes whitespace-only runs with positive width", () => {
    const w = medianCharacterWidth([run(0, 16, 0, 10, "    ")]);
    expect(w).toBe(4);
  });
});

describe("encodePageRow", () => {
  const binCount = Math.ceil(VIEW_W / W);

  it("sets spatial and letter only for a Latin letter", () => {
    const v = encodePageRow([run(0, W, 0, 10, "A")], W, VIEW_W);
    expect(v).toHaveLength(3 * binCount);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(letterMask(v, binCount)[0]).toBe(1);
    expect(nonLetterMask(v, binCount)[0]).toBe(0);
  });

  it("sets spatial and letter for a non-ASCII letter", () => {
    const v = encodePageRow([run(0, W, 0, 10, "é")], W, VIEW_W);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(letterMask(v, binCount)[0]).toBe(1);
    expect(nonLetterMask(v, binCount)[0]).toBe(0);
  });

  it("sets spatial and non-letter only for a digit", () => {
    const v = encodePageRow([run(0, W, 0, 10, "5")], W, VIEW_W);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(letterMask(v, binCount)[0]).toBe(0);
    expect(nonLetterMask(v, binCount)[0]).toBe(1);
  });

  it("sets spatial and non-letter only for punctuation", () => {
    const v = encodePageRow([run(0, W, 0, 10, ",")], W, VIEW_W);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(letterMask(v, binCount)[0]).toBe(0);
    expect(nonLetterMask(v, binCount)[0]).toBe(1);
  });

  it("sets all three masks when letter and digit overlap the same bin", () => {
    const v = encodePageRow(
      [run(2, 12, 0, 10, "A"), run(4, 14, 0, 10, "3")],
      W,
      VIEW_W,
    );
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(letterMask(v, binCount)[0]).toBe(1);
    expect(nonLetterMask(v, binCount)[0]).toBe(1);
  });

  it("leaves a gap bin zero when only whitespace occupies that slice", () => {
    const v = encodePageRow(
      [
        run(0, W, 0, 10, "A"),
        run(W, 3 * W, 0, 10, "  "),
        run(3 * W, 4 * W, 0, 10, "B"),
      ],
      W,
      VIEW_W,
    );
    expect(spatial(v, binCount)[1]).toBe(0);
    expect(letterMask(v, binCount)[1]).toBe(0);
    expect(nonLetterMask(v, binCount)[1]).toBe(0);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(spatial(v, binCount)[3]).toBe(1);
  });

  it("returns a zero vector of full length for an empty row", () => {
    const v = encodePageRow([], W, VIEW_W);
    expect(v).toHaveLength(3 * binCount);
    expect(v.every((b) => b === 0)).toBe(true);
  });

  it("sets a bin from partial slice overlap", () => {
    const v = encodePageRow([run(2, 8, 0, 10, "A")], W, VIEW_W);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(spatial(v, binCount)[1]).toBe(0);
  });

  it("sets both bins when a slice crosses a boundary", () => {
    const v = encodePageRow([run(0, 20, 0, 10, "AB")], W, VIEW_W);
    expect(spatial(v, binCount)[0]).toBe(1);
    expect(spatial(v, binCount)[1]).toBe(1);
  });

  it("concatenates spatial, letters, then non-letters", () => {
    const v = encodePageRow([run(0, W, 0, 10, "5")], W, VIEW_W);
    expect(v[binCount]).toBe(0);
    expect(v[2 * binCount]).toBe(1);
  });

  it("uses equal vector length for different rows at the same viewWidth and w", () => {
    const a = encodePageRow([run(0, 50, 0, 10, "hello")], W, VIEW_W);
    const b = encodePageRow([run(100, 200, 0, 10, "world!!")], W, VIEW_W);
    expect(a.length).toBe(b.length);
    expect(a.length).toBe(3 * binCount);
  });

  it("uses the same bin count when encoding another page’s runs", () => {
    const pageA = encodePageRow([run(0, W, 0, 10, "x")], W, VIEW_W);
    const pageB = encodePageRow([run(50, 150, 0, 10, "yyyyyyyyyy")], W, VIEW_W);
    expect(pageA.length).toBe(pageB.length);
  });

  it("uses a shorter last bin when viewWidth is not divisible by w", () => {
    const viewWidth = 25;
    const w = 10;
    const localBins = Math.ceil(viewWidth / w);
    const v = encodePageRow([run(20, 30, 0, 10, "A")], w, viewWidth);
    expect(v).toHaveLength(3 * localBins);
    expect(localBins).toBe(3);
    expect(spatial(v, localBins)[2]).toBe(1);
  });

  it("does not light bins for ink past viewWidth", () => {
    const v = encodePageRow([run(VIEW_W, VIEW_W + W, 0, 10, "A")], W, VIEW_W);
    expect(v.every((b) => b === 0)).toBe(true);
  });

  it("throws for invalid binWidth or viewWidth", () => {
    expect(() => encodePageRow([], 0, VIEW_W)).toThrow(RangeError);
    expect(() => encodePageRow([], W, -1)).toThrow(RangeError);
    expect(() => encodePageRow([], Number.NaN, VIEW_W)).toThrow(RangeError);
  });
});
