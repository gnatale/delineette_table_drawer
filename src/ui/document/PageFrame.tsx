import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { RefObject } from "react";

import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";
import { GridPanel } from "../overlay/GridPanel.tsx";
import { PageOverlay } from "../overlay/PageOverlay.tsx";
import { usePageOverlay } from "../overlay/usePageOverlay.ts";
import { PageCanvas } from "./PageCanvas.tsx";
import { usePageFrame } from "./usePageFrame.ts";
import type { QuarterTurn } from "../../pdf/rotation.ts";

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
  onApplySimilarTables: () => void;
  applyingSimilarTables: boolean;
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
  onApplySimilarTables,
  applyingSimilarTables,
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

  const panelGrid =
    session.tool === "select" && session.selection?.gridId
      ? session.editorState.grids.find(
          (grid) =>
            grid.id === session.selection!.gridId &&
            grid.pageIndex === frame.pageIndex,
        )
      : null;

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
      {panelGrid && session.selection ? (
        <GridPanel
          grid={panelGrid}
          selection={session.selection}
          viewSize={{
            viewWidth: frame.viewWidth,
            viewHeight: frame.viewHeight,
          }}
          onSplitRow={session.onSplitRow}
          onSplitColumn={session.onSplitColumn}
          onRemoveRow={session.onRemoveRow}
          onRemoveColumn={session.onRemoveColumn}
          onMergeCells={session.onMergeCells}
          onUnmergeCells={session.onUnmergeCells}
          onDeleteGrid={session.onDeleteGrid}
          onApplySimilarTables={onApplySimilarTables}
          applyingSimilarTables={applyingSimilarTables}
        />
      ) : null}
    </div>
  );
}
