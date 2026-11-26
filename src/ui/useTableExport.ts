import { useCallback, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import { buildTableDataSheets, type EditorState } from "../core/index.ts";
import { exportFileName } from "./exportFileName.ts";
import type { BannerNotifier } from "./useBanner.ts";
import {
  effectiveRotate,
  exportTableDataWorkbook,
  ExportTableDataError,
  loadTextRuns,
  pageGeometryFromProxy,
} from "../pdf/index.ts";

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Builds one `.xlsx` workbook from grid cells and PDF text, then triggers a
 * browser download. Failures are surfaced separately from document open errors.
 */
export function useTableExport(
  document: PDFDocumentProxy | null,
  editorState: EditorState,
  pageCount: number,
  sourceFileName: string | null | undefined,
  banner: BannerNotifier,
) {
  const [isExporting, setIsExporting] = useState(false);

  const onExportTables = useCallback(async () => {
    if (!document) {
      return;
    }

    banner.clear();
    setIsExporting(true);
    try {
      const pageIndices = [
        ...new Set(
          editorState.grids
            .map((grid) => grid.pageIndex)
            .filter((pageIndex) => pageIndex >= 0 && pageIndex < pageCount),
        ),
      ].sort((a, b) => a - b);

      const runsByPage = new Map<
        number,
        Awaited<ReturnType<typeof loadTextRuns>>
      >();
      for (const pageIndex of pageIndices) {
        const pageNumber = pageIndex + 1;
        const page = await document.getPage(pageNumber);
        const geometry = pageGeometryFromProxy(page);
        const offset = editorState.pageRotationOffsets[pageIndex] ?? 0;
        const rotation = effectiveRotate(geometry.pdfRotate, offset);
        const runs = await loadTextRuns(page, geometry, rotation);
        runsByPage.set(pageIndex, runs);
      }

      const sheets = buildTableDataSheets({
        grids: editorState.grids,
        pageCount,
        runsByPage,
      });

      const blob = await exportTableDataWorkbook(sheets);
      downloadBlob(blob, exportFileName(sourceFileName, "tables"));
    } catch (error: unknown) {
      if (error instanceof ExportTableDataError) {
        banner.show(error.message, "error");
      } else {
        banner.show("Could not export tables.", "error");
      }
    } finally {
      setIsExporting(false);
    }
  }, [banner, document, editorState, pageCount, sourceFileName]);

  return {
    onExportTables,
    isExporting,
  };
}
