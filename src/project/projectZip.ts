import { strFromU8, unzipSync, zipSync } from "fflate";

import type { EditorState } from "../core/types.ts";
import { ProjectFileError } from "./projectError.ts";
import {
  parseProjectJson,
  projectFileToJsonBytes,
  serializeProjectFile,
  type ParsedProjectFile,
} from "./projectJson.ts";
import { sha256Hex } from "./sha256.ts";

const SOURCE_PDF = "source.pdf";
const PROJECT_JSON = "project.json";

/** Strips leading slashes so zip entry keys match across archivers (`source.pdf` vs `/source.pdf`). */
function zipEntryName(name: string): string {
  return name.replace(/^\/+/, "");
}

function readZipEntry(
  files: Record<string, Uint8Array>,
  name: string,
): Uint8Array {
  const direct = files[name];
  if (direct) {
    return direct;
  }
  const normalized = zipEntryName(name);
  for (const [key, value] of Object.entries(files)) {
    if (zipEntryName(key) === normalized) {
      return value;
    }
  }
  throw new ProjectFileError(`Project zip is missing ${name}.`);
}

/** Packs `source.pdf` and `project.json` for the current editor state. */
export async function buildProjectZip(
  sourcePdfBytes: Uint8Array,
  editorState: EditorState,
): Promise<Uint8Array> {
  const sourceSha256 = await sha256Hex(sourcePdfBytes);
  const project = serializeProjectFile(editorState, sourceSha256);
  const jsonBytes = projectFileToJsonBytes(project);
  return zipSync({
    [SOURCE_PDF]: sourcePdfBytes,
    [PROJECT_JSON]: jsonBytes,
  });
}

export type UnpackedProject = {
  sourcePdfBytes: Uint8Array;
  parsed: ParsedProjectFile;
};

/**
 * Unpacks a project zip, verifies the PDF hash, and returns bytes plus parsed
 * JSON (before reconcile).
 */
export async function unpackProjectZip(
  zipBytes: Uint8Array,
): Promise<UnpackedProject> {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zipBytes);
  } catch {
    throw new ProjectFileError("Could not read this project zip.");
  }

  const sourcePdfBytes = readZipEntry(files, SOURCE_PDF);
  const jsonBytes = readZipEntry(files, PROJECT_JSON);

  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(jsonBytes));
  } catch {
    throw new ProjectFileError("Project file is not valid JSON.");
  }

  const parsed = parseProjectJson(raw);
  const actualHash = await sha256Hex(sourcePdfBytes);
  if (parsed.sourceSha256 !== actualHash) {
    throw new ProjectFileError(
      "Project file does not match the PDF inside the zip (hash mismatch).",
    );
  }

  return { sourcePdfBytes, parsed };
}
