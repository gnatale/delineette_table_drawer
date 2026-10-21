import { useCallback, useEffect, useRef } from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import type { Rect } from "../core/types.ts";
import type { QuarterTurn } from "../pdf/rotation.ts";
import { loadTextViewBoxes } from "../pdf/textBoxes.ts";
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
 * Memoizes {@link loadTextViewBoxes} per open document, page index, and display
 * rotation. Clears when `document` changes; drops in-flight results if the
 * document changed before they resolve.
 */
export function useTextBoxCache(document: PDFDocumentProxy | null) {
  const cacheRef = useRef(new Map<TextBoxCacheKey, Rect[]>());
  const inflightRef = useRef(new Map<TextBoxCacheKey, Promise<Rect[]>>());
  const documentRef = useRef(document);

  useEffect(() => {
    documentRef.current = document;
    cacheRef.current.clear();
    inflightRef.current.clear();
  }, [document]);

  const getTextViewBoxes = useCallback(
    async ({
      page,
      geometry,
      effectiveRotate,
    }: TextViewBoxRequest): Promise<Rect[]> => {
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
      const promise = loadTextViewBoxes(page, geometry, effectiveRotate).then(
        (boxes) => {
          if (documentRef.current === loadDocument) {
            cacheRef.current.set(key, boxes);
          }
          return boxes;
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

  return { getTextViewBoxes };
}

export type TextBoxCache = ReturnType<typeof useTextBoxCache>;
