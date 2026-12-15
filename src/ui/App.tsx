import { useCallback, useRef, useState } from "react";

import {
  DEFAULT_GRID_STYLE,
  rotatePages,
  type RotatePagesAction,
} from "../core/index.ts";
import { pageGeometryFromProxy } from "@delineette/pdf";
import {
  AppBanner,
  PageSidebar,
  PhoneDesktopNotice,
  selectedPageIndices,
  useBanner,
  usePageSelection,
  usePhoneEditorBlocked,
  zoomInFromToolbar,
  zoomOutFromToolbar,
} from "@delineette/ui";
import {
  DocumentView,
  type DocumentViewHandle,
} from "./document/DocumentView.tsx";
import { usePdfPages } from "./document/usePdfPages.ts";
import { rotationBannerMessage } from "./rotationBannerMessage.ts";
import { Toolbar } from "./toolbar/Toolbar.tsx";
import { useEditorSession } from "./editor/useEditorSession.ts";
import { useEditorUndoShortcut } from "./editor/useEditorUndoShortcut.ts";
import { useFilePickers } from "./useFilePickers.ts";
import { useOpenedSession } from "./useOpenedSession.ts";
import { usePdfExport } from "./usePdfExport.ts";
import { useTableExport } from "./useTableExport.ts";
import { useProjectSave } from "./useProjectSave.ts";
import { useTextBoxCache } from "./useTextBoxCache.ts";
import "./App.css";

const PAGE_ROTATION_WARNING =
  "Grids on the rotated pages are removed. Undo restores them.";

const PHONE_DESKTOP_NOTICE_BODY =
  "Drawing tables on PDFs needs a mouse and a larger screen. Open this page on a computer to continue.";

export default function App() {
  const phoneEditorBlocked = usePhoneEditorBlocked();
  const [scale, setScale] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [nearestPageIndex, setNearestPageIndex] = useState(0);
  const documentViewRef = useRef<DocumentViewHandle>(null);

  const onOpened = useCallback(() => {
    setScale(1);
  }, []);

  const {
    message: bannerMessage,
    dismiss: dismissBanner,
    notifier,
  } = useBanner();

  const {
    status,
    errorMessage,
    document,
    session,
    onOpenFile,
    onLoadProject,
    getSourceBytes,
  } = useOpenedSession(onOpened, notifier);

  const {
    pdfInputRef,
    projectInputRef,
    onPickPdf,
    onPickProject,
    onPdfChange,
    onProjectChange,
  } = useFilePickers(onOpenFile, (file) => {
    void onLoadProject(file);
  });

  const pageCount = document?.numPages ?? 0;
  const pages = usePdfPages(document);
  const textBoxCache = useTextBoxCache(document);
  const editorSession = useEditorSession(
    session?.id ?? null,
    session?.editorState ?? {
      grids: [],
      pageRotationOffsets: [],
      style: DEFAULT_GRID_STYLE,
    },
  );
  const pageSelection = usePageSelection(session?.id ?? null, pageCount);

  const documentOpen = status === "ready";
  const showPhoneDesktopNotice = phoneEditorBlocked && documentOpen;
  const pagesReady =
    documentOpen && pages.length === pageCount && pageCount > 0;
  const rotationEnabled =
    pagesReady && pageSelection.selection.selected.size > 0;

  const sourceFileName = session?.sourceFileName;
  const pdfExport = usePdfExport(
    document,
    getSourceBytes,
    sourceFileName,
    editorSession.editorState,
    notifier,
  );
  const tableExport = useTableExport(
    document,
    editorSession.editorState,
    pageCount,
    sourceFileName,
    notifier,
  );
  const projectSave = useProjectSave(
    getSourceBytes,
    editorSession.editorState,
    documentOpen,
    sourceFileName,
    notifier,
  );

  useEditorUndoShortcut({
    onUndo: editorSession.onUndo,
    canUndo: editorSession.canUndo,
    documentOpen,
  });

  const onZoomIn = useCallback(() => {
    zoomInFromToolbar(scale, documentViewRef.current, setScale);
  }, [scale]);

  const onZoomOut = useCallback(() => {
    zoomOutFromToolbar(scale, documentViewRef.current, setScale);
  }, [scale]);

  const onFitWidth = useCallback(() => {
    documentViewRef.current?.fitWidth();
  }, []);

  const runRotation = useCallback(
    (action: RotatePagesAction) => {
      if (!pagesReady) {
        return;
      }
      const indices = selectedPageIndices(pageSelection.selection);
      const inputs = indices.flatMap((pageIndex) => {
        const page = pages[pageIndex];
        if (!page) {
          return [];
        }
        return [
          {
            pageIndex,
            pdfRotate: pageGeometryFromProxy(page).pdfRotate,
          },
        ];
      });
      const before = editorSession.editorState;
      const after = rotatePages(before, inputs, action);
      const notice = rotationBannerMessage(before, after);
      editorSession.onRotatePages(inputs, action);
      if (notice) {
        notifier.show(notice, "notice");
      }
    },
    [editorSession, notifier, pageSelection.selection, pages, pagesReady],
  );

  const onSidebarPageClick = useCallback(
    (
      pageIndex: number,
      modifiers: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
    ) => {
      pageSelection.onPageClick(pageIndex, modifiers);
      if (!modifiers.shiftKey && !modifiers.metaKey && !modifiers.ctrlKey) {
        documentViewRef.current?.scrollToPage(pageIndex);
      }
    },
    [pageSelection],
  );

  const onPageBackgroundSelect = useCallback(
    (pageIndex: number) => {
      pageSelection.selectSinglePage(pageIndex);
    },
    [pageSelection],
  );

  return (
    <div className="app">
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="app-file-input"
        onChange={onPdfChange}
      />
      <input
        ref={projectInputRef}
        type="file"
        accept=".zip,application/zip"
        className="app-file-input"
        aria-label="Project zip file"
        onChange={onProjectChange}
      />
      <div inert={showPhoneDesktopNotice ? true : undefined}>
        <Toolbar
          scale={scale}
          onPickPdf={onPickPdf}
          onPickProject={onPickProject}
          onSaveProject={() => {
            void projectSave.onSaveProject();
          }}
          isSavingProject={projectSave.isSaving}
          onExportPdf={() => {
            void pdfExport.onExportPdf();
          }}
          isExportingPdf={pdfExport.isExporting}
          onExportTables={() => {
            void tableExport.onExportTables();
          }}
          isExportingTables={tableExport.isExporting}
          onZoomIn={onZoomIn}
          onZoomOut={onZoomOut}
          onFitWidth={onFitWidth}
          documentOpen={documentOpen}
          onUndo={editorSession.onUndo}
          canUndo={editorSession.canUndo}
          suggestFromText={editorSession.suggestFromText}
          onSuggestFromTextChange={editorSession.setSuggestFromText}
          initialRows={editorSession.initialRows}
          initialColumns={editorSession.initialColumns}
          onInitialRowsChange={editorSession.onInitialRowsChange}
          onInitialColumnsChange={editorSession.onInitialColumnsChange}
          style={editorSession.editorState.style}
          onStyleChange={editorSession.onStyleChange}
          sidebarOpen={sidebarOpen}
          onSidebarOpenChange={setSidebarOpen}
        />
      </div>
      <AppBanner message={bannerMessage} onDismiss={dismissBanner} />
      <div
        className="app-main"
        inert={showPhoneDesktopNotice ? true : undefined}
      >
        {pagesReady && sidebarOpen ? (
          <PageSidebar
            pageCount={pageCount}
            pageRotationOffsets={editorSession.editorState.pageRotationOffsets}
            selected={pageSelection.selection.selected}
            currentPageIndex={nearestPageIndex}
            onPageClick={onSidebarPageClick}
            rotationEnabled={rotationEnabled}
            rotationWarning={PAGE_ROTATION_WARNING}
            onRotateCw={() => runRotation("cw")}
            onRotateCcw={() => runRotation("ccw")}
            onResetRotation={() => runRotation("reset")}
          />
        ) : null}
        <DocumentView
          ref={documentViewRef}
          document={document}
          pages={pages}
          scale={scale}
          onScaleChange={setScale}
          status={status}
          errorMessage={errorMessage}
          onPickPdf={onPickPdf}
          onPickProject={onPickProject}
          editorSession={editorSession}
          textBoxCache={textBoxCache}
          onPageBackgroundSelect={onPageBackgroundSelect}
          onNearestPageIndexChange={setNearestPageIndex}
          phoneEditorBlocked={phoneEditorBlocked}
        />
      </div>
      {showPhoneDesktopNotice ? (
        <PhoneDesktopNotice body={PHONE_DESKTOP_NOTICE_BODY} />
      ) : null}
    </div>
  );
}
