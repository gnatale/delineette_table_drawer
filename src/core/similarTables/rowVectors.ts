import { median } from "../median.ts";
import type { TextRun } from "../types.ts";

function isLetterChar(ch: string): boolean {
  return /^\p{L}$/u.test(ch);
}

type SliceClass = "whitespace" | "letter" | "nonLetter";

function classifyChar(ch: string): SliceClass {
  if (/^\s$/u.test(ch)) {
    return "whitespace";
  }
  if (isLetterChar(ch)) {
    return "letter";
  }
  return "nonLetter";
}

function sliceOverlapsBin(
  sliceStart: number,
  sliceEnd: number,
  binStart: number,
  binEnd: number,
): boolean {
  /* Zero-width slices must not set bins; the interval test would
   * otherwise treat a point inside a bin as overlap. */
  if (!(sliceEnd > sliceStart)) {
    return false;
  }
  return sliceStart < binEnd && sliceEnd > binStart;
}

function clampSliceToView(
  sliceStart: number,
  sliceEnd: number,
  viewWidth: number,
): [number, number] {
  const start = Math.max(0, sliceStart);
  const end = Math.min(viewWidth, sliceEnd);
  if (end <= start) {
    return [0, 0];
  }
  return [start, end];
}

/**
 * Median per-character width on a page: one sample per run with
 * `text.length ≥ 1` and positive finite width. `null` when no run qualifies
 * (apply must add no grids).
 */
export function medianCharacterWidth(runs: readonly TextRun[]): number | null {
  const samples: number[] = [];
  for (const run of runs) {
    const n = run.text.length;
    if (n < 1) {
      continue;
    }
    if (
      !Number.isFinite(run.xMin) ||
      !Number.isFinite(run.xMax) ||
      !(run.xMax > run.xMin)
    ) {
      continue;
    }
    samples.push((run.xMax - run.xMin) / n);
  }
  return median(samples);
}

/**
 * Encodes one page row as three concatenated 0/1 masks (§7): spatial, letters,
 * non-letters, each of length `ceil(viewWidth / binWidth)`. Throws when
 * `binWidth` is not finite and positive, or `viewWidth` is invalid.
 */
export function encodePageRow(
  runs: readonly TextRun[],
  binWidth: number,
  viewWidth: number,
): number[] {
  if (!Number.isFinite(binWidth) || binWidth <= 0) {
    throw new RangeError("binWidth must be a finite positive number");
  }
  if (!Number.isFinite(viewWidth) || viewWidth < 0) {
    throw new RangeError("viewWidth must be a finite non-negative number");
  }

  const binCount = viewWidth === 0 ? 0 : Math.ceil(viewWidth / binWidth);
  const spatial = new Array<number>(binCount).fill(0);
  const letters = new Array<number>(binCount).fill(0);
  const nonLetters = new Array<number>(binCount).fill(0);

  for (const run of runs) {
    const n = run.text.length;
    if (n < 1) {
      continue;
    }
    if (
      !Number.isFinite(run.xMin) ||
      !Number.isFinite(run.xMax) ||
      !(run.xMax > run.xMin)
    ) {
      continue;
    }
    const width = run.xMax - run.xMin;
    for (let i = 0; i < n; i++) {
      const ch = run.text[i]!;
      const sliceClass = classifyChar(ch);
      if (sliceClass === "whitespace") {
        continue;
      }
      const rawStart = run.xMin + (i / n) * width;
      const rawEnd = run.xMin + ((i + 1) / n) * width;
      const [start, end] = clampSliceToView(rawStart, rawEnd, viewWidth);
      if (end <= start) {
        continue;
      }
      const firstBin = Math.max(0, Math.floor(start / binWidth));
      const lastBinExclusive = Math.min(binCount, Math.ceil(end / binWidth));
      for (let b = firstBin; b < lastBinExclusive; b++) {
        const binStart = b * binWidth;
        const binEnd = Math.min((b + 1) * binWidth, viewWidth);
        if (!sliceOverlapsBin(start, end, binStart, binEnd)) {
          continue;
        }
        spatial[b] = 1;
        if (sliceClass === "letter") {
          letters[b] = 1;
        } else {
          nonLetters[b] = 1;
        }
      }
    }
  }

  return [...spatial, ...letters, ...nonLetters];
}
