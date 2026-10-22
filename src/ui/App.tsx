import { useCallback, useRef, useState } from "react";

import {
  DocumentView,
  type DocumentViewHandle,
} from "./document/DocumentView.tsx";
import { zoomInFromToolbar, zoomOutFromToolbar } from "./shared/zoom.ts";
import { Toolbar } from "./toolbar/Toolbar.tsx";
import { useEditorSession } from "./editor/useEditorSession.ts";
import { useEditorUndoShortcut } from "./editor/useEditorUndoShortcut.ts";
import { usePdfDocument } from "./usePdfDocument.ts";
import { usePdfExport } from "./usePdfExport.ts";
import { useTextBoxCache } from "./useTextBoxCache.ts";
import "./App.css";

export default function App() {
  const [scale, setScale] = useState(1);
  const documentViewRef = useRef<DocumentViewHandle>(null);

  const onOpened = useCallback(() => {
    setScale(1);
  }, []);

  const { status, errorMessage, document, onOpenFile, getSourceBytes } =
    usePdfDocument(onOpened);

  const textBoxCache = useTextBoxCache(document);
  const editorSession = useEditorSession(document);
  const documentOpen = status === "ready";
  const pdfExport = usePdfExport(
    document,
    getSourceBytes,
    editorSession.editorState,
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

  return (
    <div className="app">
      {pdfExport.exportError ? (
        <p className="app-export-error" role="alert">
          {pdfExport.exportError}
        </p>
      ) : null}
      <Toolbar
        scale={scale}
        onOpenFile={onOpenFile}
        onExportPdf={() => {
          void pdfExport.onExportPdf();
        }}
        isExporting={pdfExport.isExporting}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onFitWidth={onFitWidth}
        documentOpen={documentOpen}
        onUndo={editorSession.onUndo}
        canUndo={editorSession.canUndo}
        tool={editorSession.tool}
        onToolChange={editorSession.setTool}
        suggestFromText={editorSession.suggestFromText}
        onSuggestFromTextChange={editorSession.setSuggestFromText}
        initialRows={editorSession.initialRows}
        initialColumns={editorSession.initialColumns}
        onInitialRowsChange={editorSession.onInitialRowsChange}
        onInitialColumnsChange={editorSession.onInitialColumnsChange}
        onSplitRow={editorSession.onSplitRow}
        onSplitColumn={editorSession.onSplitColumn}
        onRemoveRow={editorSession.onRemoveRow}
        onRemoveColumn={editorSession.onRemoveColumn}
        onDeleteGrid={editorSession.onDeleteGrid}
        deleteGridEnabled={editorSession.deleteGridEnabled}
        splitRowEnabled={editorSession.splitRowEnabled}
        splitColumnEnabled={editorSession.splitColumnEnabled}
        removeRowEnabled={editorSession.removeRowEnabled}
        removeColumnEnabled={editorSession.removeColumnEnabled}
      />
      <DocumentView
        ref={documentViewRef}
        document={document}
        scale={scale}
        onScaleChange={setScale}
        status={status}
        errorMessage={errorMessage}
        editorSession={editorSession}
        textBoxCache={textBoxCache}
      />
    </div>
  );
}
