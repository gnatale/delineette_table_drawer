import { useCallback, useRef, useState } from "react";

import { DEFAULT_GRID_STYLE } from "../core/index.ts";
import {
  DocumentView,
  type DocumentViewHandle,
} from "./document/DocumentView.tsx";
import { zoomInFromToolbar, zoomOutFromToolbar } from "./shared/zoom.ts";
import { Toolbar } from "./toolbar/Toolbar.tsx";
import { useEditorSession } from "./editor/useEditorSession.ts";
import { useEditorUndoShortcut } from "./editor/useEditorUndoShortcut.ts";
import { useOpenedSession } from "./useOpenedSession.ts";
import { usePdfExport } from "./usePdfExport.ts";
import { useProjectSave } from "./useProjectSave.ts";
import { useTextBoxCache } from "./useTextBoxCache.ts";
import "./App.css";

export default function App() {
  const [scale, setScale] = useState(1);
  const documentViewRef = useRef<DocumentViewHandle>(null);

  const onOpened = useCallback(() => {
    setScale(1);
  }, []);

  const {
    status,
    errorMessage,
    projectLoadError,
    sessionWarnings,
    document,
    session,
    onOpenFile,
    onLoadProject,
    getSourceBytes,
  } = useOpenedSession(onOpened);

  const textBoxCache = useTextBoxCache(document);
  const editorSession = useEditorSession(
    session?.id ?? null,
    session?.editorState ?? {
      grids: [],
      pageRotationOffsets: [],
      style: DEFAULT_GRID_STYLE,
    },
  );
  const documentOpen = status === "ready";
  const pdfExport = usePdfExport(
    document,
    getSourceBytes,
    editorSession.editorState,
  );
  const projectSave = useProjectSave(
    getSourceBytes,
    editorSession.editorState,
    documentOpen,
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
      {projectSave.saveError ? (
        <p className="app-export-error" role="alert">
          {projectSave.saveError}
        </p>
      ) : null}
      {projectLoadError ? (
        <p className="app-export-error" role="alert">
          {projectLoadError}
        </p>
      ) : null}
      {sessionWarnings.length > 0 ? (
        <div className="app-session-warnings" role="status">
          {sessionWarnings.map((message) => (
            <p key={message} className="app-session-warning">
              {message}
            </p>
          ))}
        </div>
      ) : null}
      <Toolbar
        scale={scale}
        onOpenFile={onOpenFile}
        onLoadProject={(file) => {
          void onLoadProject(file);
        }}
        onSaveProject={() => {
          void projectSave.onSaveProject();
        }}
        isSavingProject={projectSave.isSaving}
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
