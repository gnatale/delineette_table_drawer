import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { nearestPageFromLayout, scaleToFitWidth } from "./fitWidth.ts";
import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";
import { PageFrame } from "./PageFrame.tsx";
import { useEditorKeyboard } from "../editor/useEditorKeyboard.ts";
import { useDocumentPan } from "./useDocumentPan.ts";
import { useDocumentZoom } from "./useDocumentZoom.ts";
import { PAGE_STACK_PADDING_PX } from "./pageStackConstants.ts";
import { scrollTopForPage } from "./pageStackLayout.ts";
import { useApplySimilarTables } from "./useApplySimilarTables.ts";
import { usePageStackWindow } from "./usePageStackWindow.ts";
import type { QuarterTurn } from "@delineette/pdf/rotation";
import { GridPanel } from "../overlay/GridPanel.tsx";
import type { GridPanelOffset } from "../overlay/gridPanelPosition.ts";
import { DocumentEmptyCard } from "./DocumentEmptyCard.tsx";
import "./DocumentView.css";

export type DocumentViewHandle = {
  /** Record the viewport center as the point that stays fixed on the next zoom. */
  prepareZoomAnchorCenter: () => void;
  /** Record a screen point (usually the cursor) as the point that stays fixed on the next zoom. */
  prepareZoomAnchorPoint: (clientX: number, clientY: number) => void;
  fitWidth: () => void;
  scrollToPage: (pageIndex: number) => void;
};

type DocumentViewProps = {
  document: PDFDocumentProxy | null;
  pages: PDFPageProxy[];
  scale: number;
  onScaleChange: (scale: number) => void;
  status: "empty" | "loading" | "ready" | "error";
  errorMessage: string | null;
  editorSession: EditorSession;
  textBoxCache: TextBoxCache;
  /** Select-tool click on the page where no grid is hit; forwarded to the overlay. */
  onPageBackgroundSelect?: (pageIndex: number) => void;
  /** Fired when scroll or layout changes which page is nearest the viewport top. */
  onNearestPageIndexChange?: (pageIndex: number) => void;
  onPickPdf: () => void;
  onPickProject: () => void;
  phoneEditorBlocked?: boolean;
  ref?: React.Ref<DocumentViewHandle>;
};

export function DocumentView({
  document,
  pages,
  scale,
  onScaleChange,
  status,
  errorMessage,
  editorSession,
  textBoxCache,
  onPageBackgroundSelect,
  onNearestPageIndexChange,
  onPickPdf,
  onPickProject,
  phoneEditorBlocked = false,
  ref,
}: DocumentViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pageStackRef = useRef<HTMLDivElement>(null);
  const [gridPanelOffset, setGridPanelOffset] =
    useState<GridPanelOffset | null>(null);

  const pageRotationOffsets = editorSession.editorState.pageRotationOffsets;
  const { layout, visible, nearestPageIndex } = usePageStackWindow(
    scrollRef,
    pages,
    scale,
    pageRotationOffsets,
  );
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  useLayoutEffect(() => {
    onNearestPageIndexChange?.(nearestPageIndex);
  }, [nearestPageIndex, onNearestPageIndexChange]);

  const { prepareCenter, preparePoint } = useDocumentZoom(
    scrollRef,
    scale,
    onScaleChange,
  );
  const pan = useDocumentPan(scrollRef);

  const { onApplySimilarTables, applyingSimilarTables } = useApplySimilarTables(
    {
      document,
      pages,
      textBoxCache,
      editorSession,
    },
  );

  const selectedPageIndex = useMemo(() => {
    const sel = editorSession.selection;
    if (!sel) {
      return null;
    }
    const grid = editorSession.editorState.grids.find(
      (entry) => entry.id === sel.gridId,
    );
    return grid?.pageIndex ?? null;
  }, [editorSession.editorState.grids, editorSession.selection]);

  useEditorKeyboard({
    tool: editorSession.tool,
    selection: editorSession.selection,
    selectedPageIndex,
    pageRotationOffsets: editorSession.editorState.pageRotationOffsets,
    pages,
    onNudgeGrid: editorSession.onNudgeGrid,
  });

  const scrollToPage = useCallback((pageIndex: number) => {
    const scrollEl = scrollRef.current;
    const top = scrollTopForPage(layoutRef.current, pageIndex);
    if (scrollEl && top != null) {
      scrollEl.scrollTop = top;
    }
  }, []);

  const fitWidth = useCallback(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl || pages.length === 0) {
      return;
    }

    const page = nearestPageFromLayout(
      pages,
      layoutRef.current,
      scrollEl.scrollTop,
    );
    if (!page) {
      return;
    }
    const pageIndex = page.pageNumber - 1;
    const offset = (pageRotationOffsets[pageIndex] ?? 0) as QuarterTurn;
    const next = scaleToFitWidth(
      page,
      scrollEl.clientWidth,
      PAGE_STACK_PADDING_PX,
      offset,
    );
    if (next == null) {
      return;
    }

    prepareCenter();
    onScaleChange(next);
  }, [onScaleChange, pageRotationOffsets, pages, prepareCenter]);

  useImperativeHandle(
    ref,
    () => ({
      prepareZoomAnchorCenter: prepareCenter,
      prepareZoomAnchorPoint: preparePoint,
      fitWidth,
      scrollToPage,
    }),
    [fitWidth, prepareCenter, preparePoint, scrollToPage],
  );

  const showPages = status === "ready" && document && pages.length > 0;
  const showEmptyCard =
    status === "empty" || status === "loading" || status === "error";

  const mountedPages = useMemo(() => {
    if (!showPages || visible.endIndex < visible.startIndex) {
      return [];
    }
    const result = [];
    for (let i = visible.startIndex; i <= visible.endIndex; i += 1) {
      const page = pages[i];
      const entry = layout.entries[i];
      if (page && entry) {
        result.push({ page, entry });
      }
    }
    return result;
  }, [layout.entries, pages, showPages, visible.endIndex, visible.startIndex]);

  const panelGridSelection = useMemo(() => {
    const sel = editorSession.selection;
    if (editorSession.tool !== "select" || !sel) {
      return { grid: null, selection: null };
    }
    const grid = editorSession.editorState.grids.find(
      (entry) => entry.id === sel.gridId,
    );
    if (!grid) {
      return { grid: null, selection: null };
    }
    return { grid, selection: sel };
  }, [
    editorSession.editorState.grids,
    editorSession.selection,
    editorSession.tool,
  ]);

  const onGridPanelOffset = useCallback((offset: GridPanelOffset) => {
    setGridPanelOffset(offset);
  }, []);

  return (
    <div
      ref={scrollRef}
      className={`document-scroll${pan.isPanning ? " document-scroll--panning" : ""}`}
      onPointerDown={pan.onPointerDown}
      onPointerMove={pan.onPointerMove}
      onPointerUp={pan.endPan}
      onPointerCancel={pan.endPan}
    >
      {showEmptyCard ? (
        <DocumentEmptyCard
          status={status}
          errorMessage={errorMessage}
          onPickPdf={onPickPdf}
          onPickProject={onPickProject}
          phoneEditorBlocked={phoneEditorBlocked}
        />
      ) : null}
      {showPages && (
        <div
          ref={pageStackRef}
          className="page-stack"
          style={{ height: layout.stackHeight, width: layout.contentWidth }}
        >
          {mountedPages.map(({ page, entry }) => {
            const rotationOffset = (pageRotationOffsets[entry.pageIndex] ??
              0) as QuarterTurn;
            return (
              <PageFrame
                key={page.pageNumber}
                page={page}
                scale={scale}
                rotationOffset={rotationOffset}
                layoutTop={entry.top}
                layoutWidth={entry.width}
                document={document}
                session={editorSession}
                textBoxCache={textBoxCache}
                spaceHeldRef={pan.spaceHeldRef}
                onPageBackgroundSelect={onPageBackgroundSelect}
              />
            );
          })}
        </div>
      )}
      {showPages ? (
        <GridPanel
          scrollRef={scrollRef}
          tool={editorSession.tool}
          onToolChange={editorSession.setTool}
          grid={panelGridSelection.grid}
          selection={panelGridSelection.selection}
          userOffset={gridPanelOffset}
          onUserOffset={onGridPanelOffset}
          onSplitRow={editorSession.onSplitRow}
          onSplitColumn={editorSession.onSplitColumn}
          onRemoveRow={editorSession.onRemoveRow}
          onRemoveColumn={editorSession.onRemoveColumn}
          onMergeCells={editorSession.onMergeCells}
          onUnmergeCells={editorSession.onUnmergeCells}
          onDeleteGrid={editorSession.onDeleteGrid}
          onApplySimilarTables={onApplySimilarTables}
          applyingSimilarTables={applyingSimilarTables}
        />
      ) : null}
    </div>
  );
}
