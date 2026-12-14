import type { QuarterTurn } from "@delineette/pdf/rotation";

/** Minimum distance (points) between adjacent column or row boundaries on one axis. */
export const MIN_BOUNDARY_GAP_PT = 4;

/**
 * Identifies one horizontal or vertical grid edge (including outer borders).
 * View-space top-left of that edge is
 * `(colBoundaries[columnIndex], rowBoundaries[rowIndex])`; valid index ranges
 * depend on `axis` (see `validateSegmentRef`).
 */
export type SegmentRef = {
  /** `"vertical"`: line at `colBoundaries[columnIndex]`, one row span tall.
   * `"horizontal"`: line at `rowBoundaries[rowIndex]`, one column span wide. */
  axis: "vertical" | "horizontal";
  /** Row boundary index: span start for vertical segments;
   * line index for horizontal (0 … `rowBoundaries.length - 1`). */
  rowIndex: number;
  /** Column boundary index: line index for vertical (0 … `colBoundaries.length - 1`);
   * span start for horizontal. */
  columnIndex: number;
};

/**
 * One grid edge with view-space endpoints, derived from a grid’s boundaries
 * (see `enumerateSegments`). Used for overlay and export.
 */
export type GridSegment = {
  ref: SegmentRef;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type GridStyle = {
  strokeColor: string;
  strokeWidth: number;
};

export const DEFAULT_GRID_STYLE: GridStyle = {
  /* Keep a little brightness so the macOS color wheel is not a solid black disk. */
  strokeColor: "#333333",
  strokeWidth: 0.75,
};

export type Grid = {
  id: string;
  pageIndex: number;
  colBoundaries: number[];
  rowBoundaries: number[];
  rowCategories: string[][];
  removedSegments: SegmentRef[];
};

export type ViewSize = {
  viewWidth: number;
  viewHeight: number;
};

/** Axis-aligned rectangle in view space (y increases downward). */
export type Rect = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

/** One pdf.js text run: view-space ink box plus the extracted string. */
export type TextRun = Rect & { text: string };

/**
 * Grid editor snapshot: all grids, global line style, and per-page rotation
 * corrections. `pageRotationOffsets[i]` is the user offset for page `i` (added
 * to that page’s PDF `/Rotate` for display and export); the array should hold
 * one entry per page. Core does not check length — callers (session / project
 * load) must keep it aligned with the document page count.
 */
export type EditorState = {
  grids: Grid[];
  pageRotationOffsets: QuarterTurn[];
  style: GridStyle;
};
