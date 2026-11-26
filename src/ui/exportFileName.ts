export type ExportDownloadKind = "annotated" | "tables" | "project";

const FALLBACK_BY_KIND: Record<ExportDownloadKind, string> = {
  annotated: "annotated.pdf",
  tables: "tables.xlsx",
  project: "project.zip",
};

function isIllegalFileNameChar(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x20 || '<>:"/\\|?*'.includes(char);
}

/** Takes the last path segment and drops a trailing `.pdf` or `.zip` extension. */
function stemFromSourceFileName(sourceFileName: string): string {
  const base = sourceFileName.replace(/^.*[/\\]/, "").trim();
  if (/\.pdf$/i.test(base)) {
    return base.slice(0, -4);
  }
  if (/\.zip$/i.test(base)) {
    let stem = base.slice(0, -4);
    if (stem.toLowerCase().endsWith("-project")) {
      stem = stem.slice(0, -"-project".length);
    }
    return stem;
  }
  return base;
}

function sanitizeStem(stem: string): string {
  return [...stem]
    .filter((char) => !isIllegalFileNameChar(char))
    .join("")
    .trim();
}

/**
 * Builds a browser download filename from the file that opened the session
 * and the export kind. Falls back to legacy fixed names when no usable stem exists.
 */
export function exportFileName(
  sourceFileName: string | null | undefined,
  kind: ExportDownloadKind,
): string {
  if (!sourceFileName) {
    return FALLBACK_BY_KIND[kind];
  }
  const stem = sanitizeStem(stemFromSourceFileName(sourceFileName));
  if (!stem) {
    return FALLBACK_BY_KIND[kind];
  }
  switch (kind) {
    case "annotated":
      return `${stem}-annotated.pdf`;
    case "tables":
      return `${stem}-tables.xlsx`;
    case "project":
      return `${stem}-project.zip`;
  }
}
