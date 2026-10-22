import { readFileSync } from "node:fs";
import path from "node:path";

import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

import { pageGeometryFromProxy } from "../pageGeometry.ts";
import type { PageGeometry } from "../viewSpace.ts";
import { loadFixturePage } from "./loadFixturePage.ts";

export function readFixtureBytes(relativePath: string): Uint8Array {
  const absolute = path.join(process.cwd(), relativePath);
  return new Uint8Array(readFileSync(absolute));
}

/** Loads every page’s {@link PageGeometry} from a fixture PDF on disk. */
export async function loadFixturePageGeometries(
  relativePath: string,
): Promise<PageGeometry[]> {
  const absolute = path.join(process.cwd(), relativePath);
  const data = new Uint8Array(readFileSync(absolute));
  const doc = await getDocument({
    data,
    disableWorker: true,
  } as Parameters<typeof getDocument>[0]).promise;
  const geometries: PageGeometry[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
    const page = await doc.getPage(pageNumber);
    geometries.push(pageGeometryFromProxy(page));
  }
  await doc.cleanup();
  return geometries;
}

export { loadFixturePage };
