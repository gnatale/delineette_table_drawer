import { describe, expect, it } from "vitest";

import { exportFileName } from "./exportFileName.ts";

describe("exportFileName", () => {
  it("prefixes PDF exports with the uploaded stem", () => {
    expect(exportFileName("simple-table.pdf", "annotated")).toBe(
      "simple-table-annotated.pdf",
    );
    expect(exportFileName("simple-table.pdf", "tables")).toBe(
      "simple-table-tables.xlsx",
    );
    expect(exportFileName("simple-table.pdf", "project")).toBe(
      "simple-table-project.zip",
    );
  });

  it("keeps inner dots in the stem", () => {
    expect(exportFileName("report.final.pdf", "annotated")).toBe(
      "report.final-annotated.pdf",
    );
  });

  it("strips -project once when opening a saved project zip", () => {
    expect(exportFileName("simple-table-project.zip", "annotated")).toBe(
      "simple-table-annotated.pdf",
    );
    expect(exportFileName("simple-table-project.zip", "project")).toBe(
      "simple-table-project.zip",
    );
  });

  it("uses basename when a path is provided", () => {
    expect(exportFileName("/tmp/foo/bar.pdf", "tables")).toBe(
      "bar-tables.xlsx",
    );
  });

  it("strips illegal filename characters", () => {
    expect(exportFileName("bad<>name.pdf", "annotated")).toBe(
      "badname-annotated.pdf",
    );
  });

  it("falls back to fixed names when stem is empty", () => {
    expect(exportFileName("", "annotated")).toBe("annotated.pdf");
    expect(exportFileName(null, "tables")).toBe("tables.xlsx");
    expect(exportFileName(undefined, "project")).toBe("project.zip");
    expect(exportFileName("<<<.pdf", "annotated")).toBe("annotated.pdf");
  });
});
