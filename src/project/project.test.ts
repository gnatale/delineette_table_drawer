import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { defaultRowCategories } from "../core/rowCategories.ts";
import {
  DEFAULT_GRID_STYLE,
  type EditorState,
  type Grid,
} from "../core/types.ts";
import {
  COORDINATE_FIXTURES,
  fixturePath,
} from "../../scripts/coordinateFixturesSpec.ts";
import { readFixtureBytes } from "../pdf/test/loadFixtureDocument.ts";
import { ProjectFileError } from "./projectError.ts";
import { parseProjectJson, serializeProjectFile } from "./projectJson.ts";
import { reconcileProject } from "./reconcileProject.ts";
import { buildProjectZip, unpackProjectZip } from "./projectZip.ts";
import { sha256Hex } from "./sha256.ts";

const view612x792 = { viewWidth: 612, viewHeight: 792 };

function sampleEditorState(): EditorState {
  const grid: Grid = {
    id: "grid-a",
    pageIndex: 0,
    colBoundaries: [10, 300, 590],
    rowBoundaries: [10, 400, 780],
    rowCategories: defaultRowCategories(2),
    removedSegments: [],
  };
  return {
    grids: [grid],
    pageRotationOffsets: [0],
    style: DEFAULT_GRID_STYLE,
  };
}

describe("buildProjectZip / unpackProjectZip", () => {
  it("round-trips PDF bytes and editor state with matching hash", async () => {
    const sourcePdfBytes = await readFixtureBytes(
      fixturePath(COORDINATE_FIXTURES[0]!.fileName),
    );
    const editorState = sampleEditorState();
    const zipBytes = await buildProjectZip(sourcePdfBytes, editorState);
    const { sourcePdfBytes: loadedPdf, parsed } =
      await unpackProjectZip(zipBytes);

    expect(loadedPdf).toEqual(sourcePdfBytes);
    expect(parsed.grids).toEqual(editorState.grids);
    expect(parsed.pageRotationOffsets).toEqual([0]);
    expect(parsed.style).toEqual(DEFAULT_GRID_STYLE);
    expect(parsed.sourceSha256).toBe(await sha256Hex(sourcePdfBytes));
  });

  it("rejects hash mismatch", async () => {
    const sourcePdfBytes = await readFixtureBytes(
      fixturePath(COORDINATE_FIXTURES[0]!.fileName),
    );
    const hash = await sha256Hex(sourcePdfBytes);
    const badJson = {
      version: 1,
      sourceSha256: "0".repeat(64),
      pageRotationOffsets: [0],
      style: DEFAULT_GRID_STYLE,
      grids: [],
    };
    /* Check that the sourcePDF hash is not all zeros by chance (unlikely). */
    expect(hash).not.toBe("0".repeat(64));

    const zipBytes = zipSync({
      "source.pdf": sourcePdfBytes,
      "project.json": strToU8(JSON.stringify(badJson)),
    });
    await expect(unpackProjectZip(zipBytes)).rejects.toThrow(ProjectFileError);
  });

  it("rejects missing zip entries", async () => {
    const zipBytes = zipSync({ "project.json": strToU8("{}") });
    await expect(unpackProjectZip(zipBytes)).rejects.toThrow(
      /missing source\.pdf/i,
    );
  });
});

describe("parseProjectJson", () => {
  it("uses defaults for missing style and offsets on parse; reconcile warns when padding offsets", () => {
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      grids: [],
    });
    expect(parsed.pageRotationOffsets).toEqual([]);
    expect(parsed.style).toEqual(DEFAULT_GRID_STYLE);
    const { editorState, warnings } = reconcileProject(parsed, 1, [
      view612x792,
    ]);
    expect(editorState.pageRotationOffsets).toEqual([0]);
    expect(editorState.style).toEqual(DEFAULT_GRID_STYLE);
    expect(warnings.some((w) => w.includes("rotation offsets"))).toBe(true);
  });

  it("rejects unsupported version and duplicate grid ids", () => {
    expect(() =>
      parseProjectJson({ version: 2, sourceSha256: "a".repeat(64), grids: [] }),
    ).toThrow(ProjectFileError);
    expect(() =>
      parseProjectJson({
        version: 1,
        sourceSha256: "a".repeat(64),
        grids: [
          {
            id: "dup",
            pageIndex: 0,
            colBoundaries: [0, 50, 100],
            rowBoundaries: [0, 40, 80],
            removedSegments: [],
          },
          {
            id: "dup",
            pageIndex: 0,
            colBoundaries: [0, 50, 100],
            rowBoundaries: [0, 40, 80],
            removedSegments: [],
          },
        ],
      }),
    ).toThrow(/duplicate grid id/i);
  });

  it("rejects invalid rotation offset", () => {
    expect(() =>
      parseProjectJson({
        version: 1,
        sourceSha256: "a".repeat(64),
        pageRotationOffsets: [45],
        grids: [],
      }),
    ).toThrow(/rotation offset/i);
  });
});

describe("reconcileProject", () => {
  it("pads short offsets and trims long ones with warnings", () => {
    const base = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      pageRotationOffsets: [90],
      grids: [],
    });
    const padded = reconcileProject(base, 3, [
      view612x792,
      view612x792,
      view612x792,
    ]);
    expect(padded.editorState.pageRotationOffsets).toEqual([90, 0, 0]);
    expect(padded.warnings[0]).toMatch(/fewer rotation offsets/i);

    const long = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      pageRotationOffsets: [0, 90, 180, 270],
      grids: [],
    });
    const trimmed = reconcileProject(long, 2, [view612x792, view612x792]);
    expect(trimmed.editorState.pageRotationOffsets).toEqual([0, 90]);
    expect(trimmed.warnings[0]).toMatch(/extra rotation offsets/i);
  });

  it("applies default style when stored style is not export-safe", () => {
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      pageRotationOffsets: [0],
      style: { strokeColor: "red", strokeWidth: 0.75 },
      grids: [],
    });
    const { editorState, warnings } = reconcileProject(parsed, 1, [
      view612x792,
    ]);
    expect(editorState.style).toEqual(DEFAULT_GRID_STYLE);
    expect(warnings.some((w) => /line style was invalid/i.test(w))).toBe(true);
  });

  it("keeps grids on missing pages and warns", () => {
    const grid: Grid = {
      id: "orphan",
      pageIndex: 5,
      colBoundaries: [0, 50, 100],
      rowBoundaries: [0, 40, 80],
      rowCategories: defaultRowCategories(2),
      removedSegments: [],
    };
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      pageRotationOffsets: [0],
      grids: [grid],
    });
    const { editorState, warnings } = reconcileProject(parsed, 1, [
      view612x792,
    ]);
    expect(editorState.grids).toEqual([grid]);
    expect(warnings.some((w) => /not in this PDF/i.test(w))).toBe(true);
  });

  it("drops grids that fail validateGrid on an existing page", () => {
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      pageRotationOffsets: [0],
      grids: [
        {
          id: "bad",
          pageIndex: 0,
          colBoundaries: [0, 3],
          rowBoundaries: [0, 40, 80],
          removedSegments: [],
        },
      ],
    });
    const { editorState, warnings } = reconcileProject(parsed, 1, [
      view612x792,
    ]);
    expect(editorState.grids).toEqual([]);
    expect(warnings.some((w) => /was skipped/i.test(w))).toBe(true);
  });
});

describe("serializeProjectFile", () => {
  it("embeds the supplied hash", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const hash = await sha256Hex(bytes);
    const file = serializeProjectFile(sampleEditorState(), hash);
    expect(file.sourceSha256).toBe(hash);
    expect(file.version).toBe(1);
  });

  it("always writes rowCategories on each grid", () => {
    const file = serializeProjectFile(sampleEditorState(), "a".repeat(64));
    expect(file.grids[0]!.rowCategories).toEqual(defaultRowCategories(2));
  });
});

describe("rowCategories in project JSON", () => {
  it("defaults missing rowCategories on parse to H = 1", () => {
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      grids: [
        {
          id: "legacy",
          pageIndex: 0,
          colBoundaries: [0, 50, 100],
          rowBoundaries: [0, 40, 80],
          removedSegments: [],
        },
      ],
    });
    expect(parsed.grids[0]!.rowCategories).toEqual(defaultRowCategories(2));
  });

  it("round-trips explicit prefixes", () => {
    const categories = [["header"], ["header"], ["data"]];
    const editor: EditorState = {
      grids: [
        {
          id: "g",
          pageIndex: 0,
          colBoundaries: [0, 50, 100],
          rowBoundaries: [0, 20, 40, 80],
          rowCategories: categories,
          removedSegments: [],
        },
      ],
      pageRotationOffsets: [0],
      style: DEFAULT_GRID_STYLE,
    };
    const file = serializeProjectFile(editor, "a".repeat(64));
    const parsed = parseProjectJson(file);
    expect(parsed.grids[0]!.rowCategories).toEqual(categories);
  });

  it("rejects invalid rowCategories shape", () => {
    expect(() =>
      parseProjectJson({
        version: 1,
        sourceSha256: "a".repeat(64),
        grids: [
          {
            id: "bad",
            pageIndex: 0,
            colBoundaries: [0, 50, 100],
            rowBoundaries: [0, 40, 80],
            rowCategories: "nope",
            removedSegments: [],
          },
        ],
      }),
    ).toThrow(/row categories/i);
  });

  it("drops a grid whose categories are not a header prefix", () => {
    const parsed = parseProjectJson({
      version: 1,
      sourceSha256: "a".repeat(64),
      grids: [
        {
          id: "bad",
          pageIndex: 0,
          colBoundaries: [0, 50, 100],
          rowBoundaries: [0, 40, 80],
          rowCategories: [["data"], ["header"]],
          removedSegments: [],
        },
      ],
    });
    const { editorState, warnings } = reconcileProject(parsed, 1, [
      view612x792,
    ]);
    expect(editorState.grids).toEqual([]);
    expect(warnings.some((w) => /was skipped/i.test(w))).toBe(true);
  });
});
