/**
 * Generates `test-fixtures/tables/clinical-ae-landscape.pdf`: an 8-page landscape
 * document with one long, 10-column adverse-event table (fake data).
 *
 * Modelled on a clinical study report listing of adverse events by MedDRA system
 * organ class (SOC), preferred term (PT) and relationship to study medication:
 * - Two-level column headers (a group header over each treatment arm).
 * - "n" and "%" columns sit close together inside each arm, with a larger gap
 *   between arms.
 * - PT rows are indented under SOC rows; relationship sub-rows leave the label
 *   cell blank (a vertically merged cell).
 * - The table breaks across pages mid-SOC and the header repeats on every page.
 * - Free text sits above (page 1) and below (last page) the table.
 *
 * All data is synthetic and the generator is deterministic (seeded PRNG).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

const OUTPUT_PATH = "test-fixtures/tables/clinical-ae-landscape.pdf";
const EXPECTED_PAGE_COUNT = 8;

const PAGE_WIDTH = 792;
const PAGE_HEIGHT = 612;
const MARGIN_X = 36;

const FONT_SIZE = 8;
const ROW_HEIGHT = 10.5;
const BODY_BOTTOM_Y = 82;

const PROTOCOL = "KRX-2031-04 (VELA-2)";
const DATA_LOCK = "Data Lock: March 14, 2026";
const TABLE_TITLE_LINES = [
  "Table 14.3.1.4.2B",
  "Adverse Events by MedDRA System Organ Class, Preferred Term, Relationship to Study Medication and",
  "Treatment Received Group",
  "Double-Blind Treatment Period - Safety Population",
];

const LABEL_X = 40;
const PT_INDENT = 12;
const RELATIONSHIP_X = 292;
const GROUP_START_X = 392;
const GROUP_WIDTH = 90;
/** Right edge of the "n" text, relative to the group start. */
const COUNT_RIGHT_OFFSET = 36;
/**
 * Right edge of the "%" text, relative to the group start. Kept only 25pt after
 * the "n" right edge so the two columns nearly touch (a 5-character value such
 * as "12.5%" leaves a gap of about 2pt).
 */
const PERCENT_RIGHT_OFFSET = COUNT_RIGHT_OFFSET + 25;
/** Widest percentage text, used to find the left edge of the "%" column. */
const WIDEST_PERCENT_TEXT = "00.0%";
const TABLE_RIGHT_X =
  GROUP_START_X + GROUP_WIDTH * 3 + PERCENT_RIGHT_OFFSET + 6;

type Arm = {
  name: string;
  n: number;
  /** Multiplier applied to drug-related event rates. */
  drugFactor: number;
};

const ARMS: Arm[] = [
  { name: "Zorvelide 40 mg", n: 112, drugFactor: 1.1 },
  { name: "Zorvelide 80 mg", n: 108, drugFactor: 1.7 },
  { name: "Placebo", n: 110, drugFactor: 0.7 },
];
const TOTAL_N = ARMS.reduce((sum, arm) => sum + arm.n, 0);

const RELATIONSHIPS = [
  "Unrelated",
  "Possibly related",
  "Probably related",
  "Definitely related",
] as const;
type Relationship = (typeof RELATIONSHIPS)[number];

type PreferredTermSpec = { name: string; rate: number };
type SocSpec = {
  name: string;
  /** Events in this SOC are mostly unrelated to study medication. */
  background: boolean;
  terms: PreferredTermSpec[];
};

const SOC_SPECS: SocSpec[] = [
  {
    name: "Gastrointestinal disorders",
    background: false,
    terms: [
      { name: "Abdominal distension", rate: 0.03 },
      { name: "Abdominal pain", rate: 0.08 },
      { name: "Constipation", rate: 0.06 },
      { name: "Diarrhoea", rate: 0.15 },
      { name: "Dry mouth", rate: 0.05 },
      { name: "Dyspepsia", rate: 0.07 },
      { name: "Flatulence", rate: 0.03 },
      { name: "Gastritis", rate: 0.03 },
      { name: "Nausea", rate: 0.19 },
      { name: "Vomiting", rate: 0.1 },
    ],
  },
  {
    name: "General disorders and administration site conditions",
    background: false,
    terms: [
      { name: "Asthenia", rate: 0.05 },
      { name: "Chest discomfort", rate: 0.03 },
      { name: "Fatigue", rate: 0.11 },
      { name: "Injection site pain", rate: 0.04 },
      { name: "Irritability", rate: 0.05 },
      { name: "Malaise", rate: 0.03 },
      { name: "Pyrexia", rate: 0.07 },
      { name: "Thirst", rate: 0.03 },
    ],
  },
  {
    name: "Infections and infestations",
    background: true,
    terms: [
      { name: "Bronchitis", rate: 0.05 },
      { name: "Cellulitis", rate: 0.02 },
      { name: "Ear infection", rate: 0.04 },
      { name: "Gastroenteritis viral", rate: 0.06 },
      { name: "Influenza", rate: 0.07 },
      { name: "Nasopharyngitis", rate: 0.13 },
      { name: "Pharyngitis streptococcal", rate: 0.03 },
      { name: "Sinusitis", rate: 0.05 },
      { name: "Upper respiratory tract infection", rate: 0.11 },
      { name: "Urinary tract infection", rate: 0.04 },
    ],
  },
  {
    name: "Investigations",
    background: false,
    terms: [
      { name: "Alanine aminotransferase increased", rate: 0.06 },
      { name: "Aspartate aminotransferase increased", rate: 0.05 },
      { name: "Blood creatine phosphokinase increased", rate: 0.04 },
      { name: "Heart rate increased", rate: 0.03 },
      { name: "Lipase increased", rate: 0.02 },
      { name: "Weight decreased", rate: 0.04 },
      { name: "Weight increased", rate: 0.06 },
    ],
  },
  {
    name: "Musculoskeletal and connective tissue disorders",
    background: false,
    terms: [
      { name: "Arthralgia", rate: 0.06 },
      { name: "Back pain", rate: 0.06 },
      { name: "Muscle spasms", rate: 0.04 },
      { name: "Musculoskeletal stiffness", rate: 0.03 },
      { name: "Myalgia", rate: 0.05 },
      { name: "Pain in extremity", rate: 0.04 },
    ],
  },
  {
    name: "Nervous system disorders",
    background: false,
    terms: [
      { name: "Dizziness", rate: 0.09 },
      { name: "Dysgeusia", rate: 0.04 },
      { name: "Headache", rate: 0.16 },
      { name: "Migraine", rate: 0.04 },
      { name: "Paraesthesia", rate: 0.04 },
      { name: "Somnolence", rate: 0.08 },
      { name: "Syncope", rate: 0.02 },
      { name: "Tremor", rate: 0.06 },
    ],
  },
  {
    name: "Psychiatric disorders",
    background: false,
    terms: [
      { name: "Agitation", rate: 0.04 },
      { name: "Anxiety", rate: 0.06 },
      { name: "Depressed mood", rate: 0.04 },
      { name: "Insomnia", rate: 0.07 },
      { name: "Mood swings", rate: 0.03 },
      { name: "Nightmare", rate: 0.03 },
    ],
  },
  {
    name: "Skin and subcutaneous tissue disorders",
    background: false,
    terms: [
      { name: "Acne", rate: 0.05 },
      { name: "Alopecia", rate: 0.04 },
      { name: "Dermatitis contact", rate: 0.03 },
      { name: "Erythema", rate: 0.03 },
      { name: "Hyperhidrosis", rate: 0.04 },
      { name: "Pruritus", rate: 0.05 },
      { name: "Rash", rate: 0.09 },
    ],
  },
];

/** Relative share of each relationship category among a term's events. */
const DRUG_RELATED_WEIGHTS = [0.5, 0.26, 0.17, 0.07];
const BACKGROUND_WEIGHTS = [0.94, 0.04, 0.02, 0];
const RATE_SCALE = 1;

type CountRow = {
  /** Subjects per arm, in `ARMS` order. */
  counts: number[];
};

type TableRow = CountRow & {
  level: "soc" | "pt";
  /** SOC/PT name, present only on the first row of a block. */
  label: string;
  relationship: Relationship;
};

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function samplePoisson(mean: number, random: () => number): number {
  const limit = Math.exp(-mean);
  let count = 0;
  let product = random();
  while (product > limit) {
    count += 1;
    product *= random();
  }
  return count;
}

function buildPreferredTermRows(
  term: PreferredTermSpec,
  background: boolean,
  random: () => number,
): TableRow[] {
  const weights = background ? BACKGROUND_WEIGHTS : DRUG_RELATED_WEIGHTS;
  const rows: TableRow[] = [];
  RELATIONSHIPS.forEach((relationship, relationshipIndex) => {
    const weight = weights[relationshipIndex];
    const counts = ARMS.map((arm) => {
      const drugFactor = relationshipIndex === 0 ? 1 : arm.drugFactor;
      const mean = arm.n * term.rate * RATE_SCALE * weight * drugFactor;
      return Math.min(arm.n, samplePoisson(mean, random));
    });
    if (counts.some((count) => count > 0)) {
      rows.push({
        level: "pt",
        label: "",
        relationship,
        counts,
      });
    }
  });
  if (rows.length === 0) {
    rows.push({
      level: "pt",
      label: "",
      relationship: "Unrelated",
      counts: ARMS.map((_, armIndex) => (armIndex === 0 ? 1 : 0)),
    });
  }
  rows[0].label = term.name;
  return rows;
}

function buildSocRows(socName: string, termBlocks: TableRow[][]): TableRow[] {
  const rows: TableRow[] = [];
  RELATIONSHIPS.forEach((relationship) => {
    const matching = termBlocks
      .flat()
      .filter((row) => row.relationship === relationship);
    if (matching.length === 0) {
      return;
    }
    const counts = ARMS.map((arm, armIndex) => {
      const values = matching.map((row) => row.counts[armIndex]);
      const largest = Math.max(...values);
      const total = values.reduce((sum, value) => sum + value, 0);
      return Math.min(arm.n, Math.max(largest, Math.round(total * 0.85)));
    });
    rows.push({ level: "soc", label: "", relationship, counts });
  });
  rows[0].label = socName;
  return rows;
}

function buildTableRows(): TableRow[] {
  const random = createRandom(20260314);
  const rows: TableRow[] = [];
  for (const soc of SOC_SPECS) {
    const termBlocks = soc.terms.map((term) =>
      buildPreferredTermRows(term, soc.background, random),
    );
    rows.push(...buildSocRows(soc.name, termBlocks));
    for (const block of termBlocks) {
      rows.push(...block);
    }
  }
  return rows;
}

function formatPercent(count: number, total: number): string {
  return count === 0 ? "" : `${((count / total) * 100).toFixed(1)}%`;
}

type Fonts = { regular: PDFFont; bold: PDFFont };

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size = FONT_SIZE,
): void {
  page.drawText(text, { x, y, size, font, color: rgb(0, 0, 0) });
}

function drawRightAligned(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size = FONT_SIZE,
): void {
  drawText(
    page,
    text,
    rightX - font.widthOfTextAtSize(text, size),
    y,
    font,
    size,
  );
}

function drawCentered(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size = FONT_SIZE,
): void {
  drawText(
    page,
    text,
    centerX - font.widthOfTextAtSize(text, size) / 2,
    y,
    font,
    size,
  );
}

function drawRule(
  page: PDFPage,
  y: number,
  startX: number,
  endX: number,
  thickness = 0.5,
): void {
  page.drawLine({
    start: { x: startX, y },
    end: { x: endX, y },
    thickness,
    color: rgb(0, 0, 0),
  });
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current === "" ? word : `${current} ${word}`;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current !== "") {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current !== "") {
    lines.push(current);
  }
  return lines;
}

const INTRO_HEADING = "14.3.1 Treatment-Emergent Adverse Events";
const INTRO_PARAGRAPH =
  "Treatment-emergent adverse events (TEAEs) were coded with MedDRA version 27.0 and are summarised below by " +
  "system organ class and preferred term for the double-blind treatment period. Each participant is counted once " +
  "per SOC and once per PT, using the strongest relationship to study medication as assessed by the investigator. " +
  "Participants with more than one event in the same SOC or PT are counted once at that level. Percentages are " +
  "based on the number of participants in the safety population for each treatment group.";

const FOOTER_NOTE_LINES = [
  "Note: The percentages are based on the total number of safety participants in each treatment group or total.",
  "      Participants are counted once at each SOC and PT level, using the strongest relationship to study medication.",
];

const TRAILER_LINES = [
  "Abbreviations: MedDRA = Medical Dictionary for Regulatory Activities; N = number of participants in the safety population;",
  "n = number of participants with at least one event; SOC = system organ class; PT = preferred term.",
  "Source: ADAE, ADSL   Program: t_ae_soc_pt_rel.sas   Run date: 14MAR2026 09:41",
];

function drawPageFurniture(
  page: PDFPage,
  fonts: Fonts,
  pageNumber: number,
): void {
  const centerX = PAGE_WIDTH / 2;
  drawCentered(page, "REDACTED", centerX, 590, fonts.regular, 8);
  drawText(page, `Protocol: ${PROTOCOL}`, MARGIN_X, 580, fonts.regular, 8);
  drawRightAligned(
    page,
    DATA_LOCK,
    PAGE_WIDTH - MARGIN_X,
    580,
    fonts.regular,
    8,
  );
  drawText(page, "CONFIDENTIAL", MARGIN_X, 570, fonts.regular, 8);

  FOOTER_NOTE_LINES.forEach((line, index) => {
    drawText(page, line, MARGIN_X, 58 - index * 9, fonts.regular, 7);
  });
  drawCentered(page, String(pageNumber), centerX, 30, fonts.regular, 8);
}

/** Draws the title and returns the y of the last title baseline. */
function drawTitle(page: PDFPage, fonts: Fonts, topY: number): number {
  let y = topY;
  TABLE_TITLE_LINES.forEach((line) => {
    drawCentered(page, line, PAGE_WIDTH / 2, y, fonts.bold, 9);
    y -= 11;
  });
  return y + 11;
}

/** Draws the two-level column header and returns the y for the first body row. */
function drawColumnHeader(page: PDFPage, fonts: Fonts, topY: number): number {
  const groupsLeftX = GROUP_START_X;
  const groupsRightX = TABLE_RIGHT_X;

  // Level 1: one header over all treatment arms.
  drawCentered(
    page,
    "Treatment Received Group",
    (groupsLeftX + groupsRightX) / 2,
    topY,
    fonts.bold,
  );
  drawRule(page, topY - 3, groupsLeftX + 2, groupsRightX);

  // Level 2: arm name and N, with a rule under each arm.
  const armNameY = topY - 14;
  const armCountY = armNameY - 10;
  const columnLabelY = armCountY - 12;
  const groups = [
    ...ARMS.map((arm) => ({ name: arm.name, n: arm.n })),
    { name: "Total", n: TOTAL_N },
  ];
  const percentColumnWidth = fonts.regular.widthOfTextAtSize(
    WIDEST_PERCENT_TEXT,
    FONT_SIZE,
  );
  groups.forEach((group, groupIndex) => {
    const startX = GROUP_START_X + groupIndex * GROUP_WIDTH;
    // Centre over the span from the widest "n" text to the "%" right edge.
    const centerX =
      startX + (COUNT_RIGHT_OFFSET - 14 + PERCENT_RIGHT_OFFSET) / 2;
    drawCentered(page, group.name, centerX, armNameY, fonts.bold);
    drawCentered(page, `(N=${group.n})`, centerX, armCountY, fonts.bold);
    drawRule(
      page,
      armCountY - 3,
      startX + COUNT_RIGHT_OFFSET - 20,
      startX + PERCENT_RIGHT_OFFSET + 2,
    );
    // Level 3: n and % labels.
    drawRightAligned(
      page,
      "n",
      startX + COUNT_RIGHT_OFFSET,
      columnLabelY,
      fonts.bold,
    );
    // The "%" label is left-aligned with the left edge of the percent column.
    drawText(
      page,
      "%",
      startX + PERCENT_RIGHT_OFFSET - percentColumnWidth,
      columnLabelY,
      fonts.bold,
    );
  });

  drawText(
    page,
    "System Organ Class (SOC)/Preferred Term (PT)",
    LABEL_X,
    columnLabelY,
    fonts.bold,
  );
  drawText(page, "Relationship", RELATIONSHIP_X, columnLabelY, fonts.bold);

  const ruleY = columnLabelY - 4;
  drawRule(page, ruleY, MARGIN_X, TABLE_RIGHT_X + 4);
  return ruleY - 12;
}

function drawRow(page: PDFPage, fonts: Fonts, row: TableRow, y: number): void {
  if (row.label !== "") {
    drawText(
      page,
      row.label,
      row.level === "soc" ? LABEL_X : LABEL_X + PT_INDENT,
      y,
      fonts.regular,
    );
  }
  drawText(page, row.relationship, RELATIONSHIP_X, y, fonts.regular);

  const totals = row.counts.reduce((sum, count) => sum + count, 0);
  const columns = [
    ...row.counts.map((count, armIndex) => ({
      count,
      total: ARMS[armIndex].n,
    })),
    { count: totals, total: TOTAL_N },
  ];
  columns.forEach((column, groupIndex) => {
    const startX = GROUP_START_X + groupIndex * GROUP_WIDTH;
    drawRightAligned(
      page,
      String(column.count),
      startX + COUNT_RIGHT_OFFSET,
      y,
      fonts.regular,
    );
    const percent = formatPercent(column.count, column.total);
    if (percent !== "") {
      drawRightAligned(
        page,
        percent,
        startX + PERCENT_RIGHT_OFFSET,
        y,
        fonts.regular,
      );
    }
  });
}

/** Splits rows into pages, keeping each PT's relationship sub-rows together. */
function paginate(
  rows: TableRow[],
  firstPageCapacity: number,
  pageCapacity: number,
): TableRow[][] {
  const pages: TableRow[][] = [[]];
  let capacity = firstPageCapacity;
  let index = 0;
  while (index < rows.length) {
    let blockEnd = index + 1;
    while (blockEnd < rows.length && rows[blockEnd].label === "") {
      blockEnd += 1;
    }
    const block = rows.slice(index, blockEnd);
    let current = pages[pages.length - 1];
    if (current.length + block.length > capacity && current.length > 0) {
      current = [];
      pages.push(current);
      capacity = pageCapacity;
    }
    current.push(...block);
    index = blockEnd;
  }
  return pages;
}

async function buildPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Fake clinical study report - adverse events (test fixture)");
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };

  const introLines = wrapText(
    INTRO_PARAGRAPH,
    fonts.regular,
    FONT_SIZE,
    PAGE_WIDTH - MARGIN_X * 2,
  );
  const introHeight = 14 + introLines.length * 10.5 + 14;

  const titleTopContinuation = 548;
  const titleTopFirst = titleTopContinuation - introHeight;
  // Distance from the first title baseline to the first body row: title lines,
  // an 18pt gap, the three-level column header (40pt) and the rule gap (12pt).
  const headerBlockHeight = (TABLE_TITLE_LINES.length - 1) * 11 + 18 + 40 + 12;
  const firstRowYContinuation = titleTopContinuation - headerBlockHeight;
  const firstRowYFirst = titleTopFirst - headerBlockHeight;
  const rowsOnPage = (firstRowY: number) =>
    Math.floor((firstRowY - BODY_BOTTOM_Y) / ROW_HEIGHT) + 1;

  const pages = paginate(
    buildTableRows(),
    rowsOnPage(firstRowYFirst),
    rowsOnPage(firstRowYContinuation),
  );
  if (pages.length !== EXPECTED_PAGE_COUNT) {
    throw new Error(
      `Expected ${EXPECTED_PAGE_COUNT} pages but laid out ${pages.length}; adjust SOC_SPECS.`,
    );
  }

  pages.forEach((pageRows, pageIndex) => {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    drawPageFurniture(page, fonts, pageIndex + 1);

    let titleTop = titleTopContinuation;
    if (pageIndex === 0) {
      drawText(page, INTRO_HEADING, MARGIN_X, 548, fonts.bold, 9);
      introLines.forEach((line, lineIndex) => {
        drawText(page, line, MARGIN_X, 534 - lineIndex * 10.5, fonts.regular);
      });
      titleTop = titleTopFirst;
    }

    const lastTitleY = drawTitle(page, fonts, titleTop);
    let y = drawColumnHeader(page, fonts, lastTitleY - 18);
    for (const row of pageRows) {
      drawRow(page, fonts, row, y);
      y -= ROW_HEIGHT;
    }

    const closingRuleY = y + ROW_HEIGHT - 8;
    drawRule(page, closingRuleY, MARGIN_X, TABLE_RIGHT_X + 4);

    if (pageIndex === pages.length - 1) {
      let trailerY = closingRuleY - 14;
      if (trailerY - (TRAILER_LINES.length - 1) * 10 < 74) {
        throw new Error("Last page has no room for the trailer text.");
      }
      for (const line of TRAILER_LINES) {
        drawText(page, line, MARGIN_X, trailerY, fonts.regular, 7);
        trailerY -= 10;
      }
    }
  });

  return doc.save();
}

mkdirSync(path.dirname(path.join(process.cwd(), OUTPUT_PATH)), {
  recursive: true,
});
const bytes = await buildPdf();
writeFileSync(path.join(process.cwd(), OUTPUT_PATH), bytes);
console.log(`Wrote ${OUTPUT_PATH}`);
