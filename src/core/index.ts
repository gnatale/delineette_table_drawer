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
export {
  suggestGridFromText,
  type SuggestGridFromTextFailure,
  type SuggestGridFromTextResult,
} from "./suggestGrid.ts";
export {
  createGrid,
  createUniformGrid,
  type CreateGridFailure,
  type CreateGridInput,
  type CreateGridResult,
  type CreateUniformGridFailure,
  type CreateUniformGridInput,
  type CreateUniformGridResult,
} from "./createGrid.ts";
export {
  deleteGrid,
  type DeleteGridFailure,
  type DeleteGridResult,
} from "./deleteGrid.ts";
export { drawableSegments, enumerateSegments } from "./segments.ts";
export {
  removeSegment,
  restoreSegment,
  toggleSegment,
  type RemoveSegmentResult,
  type RestoreSegmentFailure,
  type RestoreSegmentResult,
  type SegmentToggleFailure,
  type ToggleSegmentResult,
} from "./toggleSegment.ts";
export { dragBoundary, moveGrid, type DragBoundaryAxis } from "./geometry.ts";
export { subdivideDraggedOuterSpan } from "./subdivideOuterSpan.ts";
export {
  splitColumnSpan,
  splitRowSpan,
  splitSpan,
  type SplitSpanAxis,
  type SplitSpanFailure,
  type SplitSpanResult,
} from "./splitSpan.ts";
export {
  removeColumnSpan,
  removeRowSpan,
  removeSpan,
  type RemoveSpanAxis,
  type RemoveSpanFailure,
  type RemoveSpanResult,
} from "./removeSpan.ts";
export {
  canMergeCells,
  canUnmergeCells,
  singleCellRangeFromSpan,
  cellRangesEqual,
  interiorSegmentRefs,
  mergeCells,
  mergedGroupAt,
  unmergeCells,
  type CellRange,
  type MergeCellsFailure,
  type MergeCellsResult,
  type UnmergeCellsFailure,
  type UnmergeCellsResult,
} from "./mergeCells.ts";
export {
  rotatePages,
  type RotatePageInput,
  type RotatePagesAction,
} from "./rotatePages.ts";
export {
  commit,
  editorStatesEqual,
  finishGesture,
  HISTORY_CAP,
  replacePresent,
  setStyle,
  undo,
  type History,
  type SetStyleFailure,
  type SetStyleResult,
} from "./history.ts";
export {
  defaultRowCategories,
  gridWithHeaderPrefix,
  headerPrefixLength,
  ROW_CATEGORY_DATA,
  ROW_CATEGORY_HEADER,
  rowCategoriesAfterRowRemove,
  rowCategoriesAfterRowSplit,
  rowCategoriesForHeaderPrefix,
  validateRowCategories,
  type RowCategoriesValidationFailure,
  type RowCategoriesValidationResult,
  type RowCategoryLabel,
} from "./rowCategories.ts";
export {
  DEFAULT_GRID_STYLE,
  MIN_BOUNDARY_GAP_PT,
  type EditorState,
  type Grid,
  type GridSegment,
  type GridStyle,
  type Rect,
  type TextRun,
  type SegmentRef,
  type ViewSize,
} from "./types.ts";
export {
  applySimilarTables,
  type ApplySimilarTablesInput,
  type ApplySimilarTablesPage,
} from "./similarTables/applySimilarTables.ts";
export {
  buildTableDataSheets,
  centerInCellRect,
  joinTextRunsInCell,
  tableSheetName,
  type BuildTableDataSheetsInput,
  type TableDataCell,
  type TableDataSheet,
} from "./tableData.ts";
