import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { applySimilarTables } from "../../core/index.ts";
import { pageGeometryFromProxy } from "../../pdf/pageGeometry.ts";
import { viewSizeForPage } from "../../pdf/viewSpace.ts";
import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";

type UseApplySimilarTablesArgs = {
  document: PDFDocumentProxy | null;
  pages: PDFPageProxy[];
  textBoxCache: TextBoxCache;
  editorSession: EditorSession;
};

/** Loads text runs on same-width pages and appends grids from `applySimilarTables`. */
export function useApplySimilarTables({
  document,
  pages,
  textBoxCache,
  editorSession,
}: UseApplySimilarTablesArgs) {
  const [applyingSimilarTables, setApplyingSimilarTables] = useState(false);
  const documentRef = useRef(document);
  useEffect(() => {
    documentRef.current = document;
  }, [document]);

  const onApplySimilarTables = useCallback(async () => {
    if (!document || applyingSimilarTables) {
      return;
    }
    const { selection, editorState } = editorSession;
    if (!selection) {
      return;
    }
    const source = editorState.grids.find(
      (grid) => grid.id === selection.gridId,
    );
    if (!source) {
      return;
    }
    const sourcePage = pages[source.pageIndex];
    if (!sourcePage) {
      return;
    }

    const offsets = editorState.pageRotationOffsets;
    const sourceGeometry = pageGeometryFromProxy(sourcePage);
    const { viewWidth: sourceViewWidth } = viewSizeForPage(
      sourceGeometry,
      offsets[source.pageIndex] ?? 0,
    );

    const sameWidthPageIndices: number[] = [];
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      const page = pages[pageIndex];
      if (!page) {
        continue;
      }
      const geometry = pageGeometryFromProxy(page);
      const { viewWidth } = viewSizeForPage(geometry, offsets[pageIndex] ?? 0);
      if (viewWidth === sourceViewWidth) {
        sameWidthPageIndices.push(pageIndex);
      }
    }

    const loadDocument = document;
    setApplyingSimilarTables(true);
    try {
      const applyPages = await Promise.all(
        sameWidthPageIndices.map(async (pageIndex) => {
          const page = pages[pageIndex]!;
          const geometry = pageGeometryFromProxy(page);
          const { viewWidth, viewHeight, effectiveRotate } = viewSizeForPage(
            geometry,
            offsets[pageIndex] ?? 0,
          );
          const runs = await textBoxCache.getTextRuns({
            page,
            geometry,
            effectiveRotate,
          });
          return { pageIndex, viewWidth, viewHeight, runs };
        }),
      );

      if (documentRef.current !== loadDocument) {
        return;
      }

      const added = applySimilarTables({
        source,
        pages: applyPages,
        existingGrids: editorSession.editorState.grids,
        allocateId: editorSession.newGridId,
      });

      if (added.length > 0) {
        editorSession.insertGrids(added);
      }
    } finally {
      setApplyingSimilarTables(false);
    }
  }, [applyingSimilarTables, document, editorSession, pages, textBoxCache]);

  return { onApplySimilarTables, applyingSimilarTables };
}
