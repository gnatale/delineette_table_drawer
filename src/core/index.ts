/** Grid model and edit operations. No pdf.js, pdf-lib, or React imports. */

export {
  boundariesAreValid,
  gridIsValid,
  segmentRefInRange,
  segmentRefsEqual,
  validateBoundaries,
  validateGrid,
  validateSegmentRef,
  type BoundariesValidationFailure,
  type BoundariesValidationResult,
  type GridValidationFailure,
  type GridValidationResult,
  type SegmentRefValidationFailure,
  type SegmentRefValidationResult,
} from "./validations.ts";
export { drawableSegments, enumerateSegments } from "./segments.ts";
export {
  DEFAULT_GRID_STYLE,
  MIN_BOUNDARY_GAP_PT,
  type EditorState,
  type Grid,
  type GridSegment,
  type GridStyle,
  type Rect,
  type SegmentRef,
  type ViewSize,
} from "./types.ts";
