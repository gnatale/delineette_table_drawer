import { useCallback, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import type { EditorState } from "../core/index.ts";
import { exportFileName } from "./exportFileName.ts";
import type { BannerNotifier } from "./useBanner.ts";
import {
  exportAnnotatedPdf,
  ExportPdfError,
  pageGeometryFromProxy,
} from "../pdf/index.ts";

function downloadPdfBytes(bytes: Uint8Array, fileName: string): void {
  const blob = new Blob([bytes.slice()], {
    type: "application/pdf",
  });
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

async function pageGeometriesFromDocument(
  pdfDocument: PDFDocumentProxy,
): Promise<ReturnType<typeof pageGeometryFromProxy>[]> {
  const geometries: ReturnType<typeof pageGeometryFromProxy>[] = [];
  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber++) {
    const page = await pdfDocument.getPage(pageNumber);
    geometries.push(pageGeometryFromProxy(page));
  }
  return geometries;
}

/**
 * Builds an annotated PDF from the open document and editor state, then triggers
 * a browser download. Export failures are surfaced separately from document open errors.
 */
export function usePdfExport(
  document: PDFDocumentProxy | null,
  getSourceBytes: () => Uint8Array | null,
  sourceFileName: string | null | undefined,
  editorState: EditorState,
  banner: BannerNotifier,
) {
  const [isExporting, setIsExporting] = useState(false);

  const onExportPdf = useCallback(async () => {
    if (!document) {
      return;
    }
    const sourcePdfBytes = getSourceBytes();
    if (!sourcePdfBytes) {
      banner.show("No PDF is loaded.", "error");
      return;
    }

    banner.clear();
    setIsExporting(true);
    try {
      const pages = await pageGeometriesFromDocument(document);
      const bytes = await exportAnnotatedPdf({
        sourcePdfBytes,
        pages,
        grids: editorState.grids,
        pageRotationOffsets: editorState.pageRotationOffsets,
        style: editorState.style,
      });
      downloadPdfBytes(bytes, exportFileName(sourceFileName, "annotated"));
    } catch (error: unknown) {
      if (error instanceof ExportPdfError) {
        banner.show(error.message, "error");
      } else {
        banner.show("Could not export this PDF.", "error");
      }
    } finally {
      setIsExporting(false);
    }
  }, [banner, document, editorState, getSourceBytes, sourceFileName]);

  return {
    onExportPdf,
    isExporting,
  };
}
