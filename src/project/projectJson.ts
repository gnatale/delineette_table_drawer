import { defaultRowCategories } from "../core/rowCategories.ts";
import {
  DEFAULT_GRID_STYLE,
  type EditorState,
  type Grid,
  type GridStyle,
  type SegmentRef,
} from "../core/types.ts";
import { isQuarterTurn, type QuarterTurn } from "@delineette/pdf/rotation";
import { ProjectFileError } from "./projectError.ts";

export const PROJECT_JSON_VERSION = 1 as const;

/**
 * On-disk shape of `project.json` inside a saved project zip (§8). Holds the
 * editor snapshot—grids in view space, per-page rotation offsets, and global
 * line style—plus `sourceSha256` so load can verify the bundled `source.pdf`.
 * Built by {@link serializeProjectFile} on save.
 */
export type ProjectFileV1 = {
  version: typeof PROJECT_JSON_VERSION;
  sourceSha256: string;
  pageRotationOffsets: QuarterTurn[];
  style: GridStyle;
  grids: Grid[];
};

/**
 * Same fields as {@link ProjectFileV1} after {@link parseProjectJson} has
 * validated `version` and applied JSON defaults; input to {@link reconcileProject}.
 */
export type ParsedProjectFile = Omit<ProjectFileV1, "version">;

function parseSegmentRef(value: unknown): SegmentRef {
  if (typeof value !== "object" || value === null) {
    throw new ProjectFileError("Invalid segment reference in project file.");
  }
  const record = value as Record<string, unknown>;
  const axis = record.axis;
  if (axis !== "vertical" && axis !== "horizontal") {
    throw new ProjectFileError("Invalid segment reference in project file.");
  }
  const rowIndex = record.rowIndex;
  const columnIndex = record.columnIndex;
  if (
    typeof rowIndex !== "number" ||
    !Number.isInteger(rowIndex) ||
    typeof columnIndex !== "number" ||
    !Number.isInteger(columnIndex)
  ) {
    throw new ProjectFileError("Invalid segment reference in project file.");
  }
  return { axis, rowIndex, columnIndex };
}

function parseNumberArray(value: unknown, label: string): number[] {
  if (!Array.isArray(value)) {
    throw new ProjectFileError(`Invalid ${label} in project file.`);
  }
  const result: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const entry = value[i];
    if (typeof entry !== "number" || !Number.isFinite(entry)) {
      throw new ProjectFileError(`Invalid ${label} in project file.`);
    }
    result.push(entry);
  }
  return result;
}

function parseStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new ProjectFileError(`Invalid ${label} in project file.`);
  }
  const result: string[] = [];
  for (let i = 0; i < value.length; i++) {
    const entry = value[i];
    if (typeof entry !== "string") {
      throw new ProjectFileError(`Invalid ${label} in project file.`);
    }
    result.push(entry);
  }
  return result;
}

function parseRowCategories(value: unknown, rowCount: number): string[][] {
  if (value === undefined) {
    return defaultRowCategories(rowCount);
  }
  if (!Array.isArray(value)) {
    throw new ProjectFileError("Invalid row categories in project file.");
  }
  return value.map((row, index) =>
    parseStringArray(row, `row categories at index ${index}`),
  );
}

function parseGrid(value: unknown): Grid {
  if (typeof value !== "object" || value === null) {
    throw new ProjectFileError("Invalid grid in project file.");
  }
  const record = value as Record<string, unknown>;
  const id = record.id;
  const pageIndex = record.pageIndex;
  if (typeof id !== "string" || id.length === 0) {
    throw new ProjectFileError("Invalid grid in project file.");
  }
  if (typeof pageIndex !== "number" || !Number.isInteger(pageIndex)) {
    throw new ProjectFileError("Invalid grid in project file.");
  }
  const colBoundaries = parseNumberArray(
    record.colBoundaries,
    "column boundaries",
  );
  const rowBoundaries = parseNumberArray(
    record.rowBoundaries,
    "row boundaries",
  );
  if (!Array.isArray(record.removedSegments)) {
    throw new ProjectFileError("Invalid grid in project file.");
  }
  const removedSegments = record.removedSegments.map(parseSegmentRef);
  const rowCategories = parseRowCategories(
    record.rowCategories,
    rowBoundaries.length - 1,
  );
  return {
    id,
    pageIndex,
    colBoundaries,
    rowBoundaries,
    rowCategories,
    removedSegments,
  };
}

/** Builds version-1 `project.json` payload from editor state and the PDF hash. */
export function serializeProjectFile(
  editorState: EditorState,
  sourceSha256: string,
): ProjectFileV1 {
  return {
    version: PROJECT_JSON_VERSION,
    sourceSha256,
    pageRotationOffsets: [...editorState.pageRotationOffsets],
    style: {
      strokeColor: editorState.style.strokeColor,
      strokeWidth: editorState.style.strokeWidth,
    },
    grids: editorState.grids.map((grid) => ({
      id: grid.id,
      pageIndex: grid.pageIndex,
      colBoundaries: [...grid.colBoundaries],
      rowBoundaries: [...grid.rowBoundaries],
      rowCategories: grid.rowCategories.map((row) => [...row]),
      removedSegments: grid.removedSegments.map((ref) => ({ ...ref })),
    })),
  };
}

/**
 * Parses and structurally validates `project.json` (version 1). Does not
 * reconcile page count or grid geometry against the PDF.
 */
export function parseProjectJson(raw: unknown): ParsedProjectFile {
  if (typeof raw !== "object" || raw === null) {
    throw new ProjectFileError("Project file is not valid JSON.");
  }
  const record = raw as Record<string, unknown>;
  if (record.version !== PROJECT_JSON_VERSION) {
    throw new ProjectFileError("Unsupported project file version.");
  }
  const sourceSha256 = record.sourceSha256;
  if (
    typeof sourceSha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(sourceSha256)
  ) {
    throw new ProjectFileError("Invalid source hash in project file.");
  }

  let pageRotationOffsets: QuarterTurn[] = [];
  if (record.pageRotationOffsets !== undefined) {
    if (!Array.isArray(record.pageRotationOffsets)) {
      throw new ProjectFileError(
        "Invalid page rotation offsets in project file.",
      );
    }
    pageRotationOffsets = record.pageRotationOffsets.map((entry, index) => {
      if (typeof entry !== "number" || !Number.isInteger(entry)) {
        throw new ProjectFileError(
          "Invalid page rotation offsets in project file.",
        );
      }
      if (!isQuarterTurn(entry)) {
        throw new ProjectFileError(
          `Invalid rotation offset at index ${index} (must be 0, 90, 180, or 270).`,
        );
      }
      return entry;
    });
  }

  let style: GridStyle = DEFAULT_GRID_STYLE;
  if (record.style !== undefined) {
    if (typeof record.style !== "object" || record.style === null) {
      throw new ProjectFileError("Invalid line style in project file.");
    }
    const styleRecord = record.style as Record<string, unknown>;
    const strokeColor = styleRecord.strokeColor;
    const strokeWidth = styleRecord.strokeWidth;
    if (typeof strokeColor !== "string" || typeof strokeWidth !== "number") {
      throw new ProjectFileError("Invalid line style in project file.");
    }
    style = { strokeColor, strokeWidth };
  }

  if (!Array.isArray(record.grids)) {
    throw new ProjectFileError("Invalid grids in project file.");
  }
  const grids = record.grids.map(parseGrid);
  const seenIds = new Set<string>();
  for (const grid of grids) {
    if (seenIds.has(grid.id)) {
      throw new ProjectFileError(
        `Duplicate grid id in project file: ${JSON.stringify(grid.id)}.`,
      );
    }
    seenIds.add(grid.id);
  }

  return {
    sourceSha256,
    pageRotationOffsets,
    style,
    grids,
  };
}

export function projectFileToJsonBytes(project: ProjectFileV1): Uint8Array {
  const text = JSON.stringify(project, null, 2);
  return new TextEncoder().encode(text);
}
