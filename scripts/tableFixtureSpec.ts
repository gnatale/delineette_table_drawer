/** Canonical layout for committed PDF under test-fixtures/tables/. */

export type TableWordSpec = {
  text: string;
  /** Baseline origin in PDF user space (y up). */
  x: number;
  y: number;
};

/** Axis-aligned table region in PDF user space (`yMin` bottom, `yMax` top). */
export type TablePdfRect = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

export type TableFixtureSpec = {
  fileName: string;
  mediaWidth: number;
  mediaHeight: number;
  rotate: 0 | 90 | 180 | 270;
  fontSize: number;
  words: TableWordSpec[];
  tablePdf: TablePdfRect;
  /** Expected internal column boundaries after suggestion (view space, rotate 0). */
  expectedColumnGutterCenters: number[];
  /** Expected internal row boundary (view space, rotate 0). */
  expectedRowMidpoint: number;
};

const SIMPLE_TABLE_WORDS: TableWordSpec[] = [
  { text: "A1", x: 80, y: 700 },
  { text: "B1", x: 260, y: 700 },
  { text: "C1", x: 440, y: 700 },
  { text: "A2", x: 80, y: 640 },
  { text: "B2", x: 260, y: 640 },
  { text: "C2", x: 440, y: 640 },
];

export const SIMPLE_TABLE_FIXTURE: TableFixtureSpec = {
  fileName: "simple-table.pdf",
  mediaWidth: 612,
  mediaHeight: 792,
  rotate: 0,
  fontSize: 12,
  words: SIMPLE_TABLE_WORDS,
  tablePdf: {
    xMin: 80,
    xMax: 456,
    yMin: 635,
    yMax: 705,
  },
  expectedColumnGutterCenters: [177.338, 357.338],
  expectedRowMidpoint: 117.84,
};

const REPEATED_TABLE_WORDS: TableWordSpec[] = [
  { text: "AAAA", x: 80, y: 700 },
  { text: "BBBB", x: 260, y: 700 },
  { text: "CCCC", x: 440, y: 700 },
  { text: "A2", x: 80, y: 640 },
  { text: "B2", x: 260, y: 640 },
  { text: "C2", x: 440, y: 640 },
  { text: "A3", x: 80, y: 580 },
  { text: "B3", x: 260, y: 580 },
  { text: "C3", x: 440, y: 580 },
];

/** Two portrait pages with the same table text for apply-similar-tables tests. */
export const REPEATED_TABLE_FIXTURE: TableFixtureSpec = {
  fileName: "repeated-table.pdf",
  mediaWidth: 612,
  mediaHeight: 792,
  rotate: 0,
  fontSize: 12,
  words: REPEATED_TABLE_WORDS,
  tablePdf: {
    xMin: SIMPLE_TABLE_FIXTURE.tablePdf.xMin,
    xMax: SIMPLE_TABLE_FIXTURE.tablePdf.xMax,
    yMin: 575,
    yMax: SIMPLE_TABLE_FIXTURE.tablePdf.yMax,
  },
  expectedColumnGutterCenters: SIMPLE_TABLE_FIXTURE.expectedColumnGutterCenters,
  expectedRowMidpoint: SIMPLE_TABLE_FIXTURE.expectedRowMidpoint,
};

export function tableFixturePath(fileName: string): string {
  return `test-fixtures/tables/${fileName}`;
}
