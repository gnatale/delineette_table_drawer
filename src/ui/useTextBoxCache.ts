import { useCallback, useEffect, useRef } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import type { TextRun } from "../core/types.ts";
import type { QuarterTurn } from "../pdf/rotation.ts";
import { loadTextRuns } from "../pdf/textBoxes.ts";
import type { PageGeometry } from "../pdf/viewSpace.ts";

type TextBoxCacheKey = string;

function cacheKey(
  pageIndex: number,
  effectiveRotate: QuarterTurn,
): TextBoxCacheKey {
  return `${pageIndex}:${effectiveRotate}`;
}

export type TextViewBoxRequest = {
  page: PDFPageProxy;
  geometry: PageGeometry;
  effectiveRotate: QuarterTurn;
};

/**
 * Memoizes {@link loadTextRuns} per open document, page index, and display
 * rotation. Clears when `document` changes; drops in-flight results if the
 * document changed before they resolve.
 */
export function useTextBoxCache(document: PDFDocumentProxy | null) {
  const cacheRef = useRef(new Map<TextBoxCacheKey, TextRun[]>());
  const inflightRef = useRef(new Map<TextBoxCacheKey, Promise<TextRun[]>>());
  const documentRef = useRef(document);

  useEffect(() => {
    documentRef.current = document;
    cacheRef.current.clear();
    inflightRef.current.clear();
  }, [document]);

  const getTextRuns = useCallback(
    async ({
      page,
      geometry,
      effectiveRotate,
    }: TextViewBoxRequest): Promise<TextRun[]> => {
      if (!document) {
        return [];
      }

      const key = cacheKey(geometry.pageIndex, effectiveRotate);
      const cached = cacheRef.current.get(key);
      if (cached) {
        return cached;
      }

      const inflight = inflightRef.current.get(key);
      if (inflight) {
        return inflight;
      }

      const loadDocument = document;
      const promise = loadTextRuns(page, geometry, effectiveRotate).then(
        (runs) => {
          if (documentRef.current === loadDocument) {
            cacheRef.current.set(key, runs);
          }
          return runs;
        },
      );

      inflightRef.current.set(key, promise);
      try {
        return await promise;
      } finally {
        if (inflightRef.current.get(key) === promise) {
          inflightRef.current.delete(key);
        }
      }
    },
    [document],
  );

  return { getTextRuns };
}

export type TextBoxCache = ReturnType<typeof useTextBoxCache>;
