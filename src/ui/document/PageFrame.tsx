import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { RefObject } from "react";

import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";
import { PageOverlay } from "../overlay/PageOverlay.tsx";
import { usePageOverlay } from "../overlay/usePageOverlay.ts";
import { PageCanvas } from "./PageCanvas.tsx";
import { usePageFrame } from "./usePageFrame.ts";
import type { QuarterTurn } from "../../pdf/rotation.ts";

type PageFrameProps = {
  page: PDFPageProxy;
  scale: number;
  rotationOffset: QuarterTurn;
  document: PDFDocumentProxy | null;
  session: EditorSession;
  textBoxCache: TextBoxCache;
  spaceHeldRef: RefObject<boolean>;
};

/** One PDF page with aligned canvas and grid overlay. */
export function PageFrame({
  page,
  scale,
  rotationOffset,
  document,
  session,
  textBoxCache,
  spaceHeldRef,
}: PageFrameProps) {
  const frame = usePageFrame(page, scale, rotationOffset);
  const overlay = usePageOverlay({
    page,
    frame,
    scale,
    document,
    session,
    textBoxCache,
    spaceHeldRef,
  });

  return (
    <div className="page-wrapper" data-page-wrapper={page.pageNumber}>
      <PageCanvas page={page} scale={scale} rotation={frame.effectiveRotate} />
      <PageOverlay {...overlay} />
    </div>
  );
}
