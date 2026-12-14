import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { RefObject } from "react";

import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";
import { PageOverlay } from "../overlay/PageOverlay.tsx";
import { usePageOverlay } from "../overlay/usePageOverlay.ts";
import { PageCanvas } from "./PageCanvas.tsx";
import { usePageFrame } from "./usePageFrame.ts";
import type { QuarterTurn } from "@delineette/pdf/rotation";

type PageFrameProps = {
  page: PDFPageProxy;
  scale: number;
  rotationOffset: QuarterTurn;
  layoutTop: number;
  layoutWidth: number;
  document: PDFDocumentProxy | null;
  session: EditorSession;
  textBoxCache: TextBoxCache;
  spaceHeldRef: RefObject<boolean>;
  onPageBackgroundSelect?: (pageIndex: number) => void;
};

/** One PDF page with aligned canvas and grid overlay. */
export function PageFrame({
  page,
  scale,
  rotationOffset,
  layoutTop,
  layoutWidth,
  document,
  session,
  textBoxCache,
  spaceHeldRef,
  onPageBackgroundSelect,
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
    onPageBackgroundSelect,
  });

  return (
    <div
      className="page-wrapper"
      data-page-wrapper={page.pageNumber}
      style={{
        top: layoutTop,
        width: layoutWidth,
        left: `calc((100% - ${layoutWidth}px) / 2)`,
      }}
    >
      {rotationOffset !== 0 ? (
        <span
          className="page-wrapper__rotation-badge"
          title={`Rotation correction ${rotationOffset}°`}
        >
          {rotationOffset}°
        </span>
      ) : null}
      <PageCanvas page={page} scale={scale} rotation={frame.effectiveRotate} />
      <PageOverlay {...overlay} />
    </div>
  );
}
