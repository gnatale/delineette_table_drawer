import { useRef, type ChangeEvent } from "react";

import type { EditorTool } from "../editor/useEditorSession.ts";
import { formatZoomPercent } from "../shared/zoom.ts";
import "./Toolbar.css";

type ToolbarProps = {
  scale: number;
  onOpenFile: (file: File) => void;
  onLoadProject: (file: File) => void;
  onSaveProject: () => void;
  isSavingProject: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitWidth: () => void;
  documentOpen: boolean;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  suggestFromText: boolean;
  onSuggestFromTextChange: (enabled: boolean) => void;
  initialRows: number;
  initialColumns: number;
  onInitialRowsChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onInitialColumnsChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSplitRow: () => void;
  onSplitColumn: () => void;
  onRemoveRow: () => void;
  onRemoveColumn: () => void;
  onDeleteGrid: () => void;
  deleteGridEnabled: boolean;
  splitRowEnabled: boolean;
  splitColumnEnabled: boolean;
  removeRowEnabled: boolean;
  removeColumnEnabled: boolean;
  onUndo: () => void;
  canUndo: boolean;
  onExportPdf: () => void;
  isExporting: boolean;
  rotationEnabled: boolean;
  onRotateCw: () => void;
  onRotateCcw: () => void;
  onResetRotation: () => void;
};

export function Toolbar({
  scale,
  onOpenFile,
  onLoadProject,
  onSaveProject,
  isSavingProject,
  onZoomIn,
  onZoomOut,
  onFitWidth,
  documentOpen,
  tool,
  onToolChange,
  suggestFromText,
  onSuggestFromTextChange,
  initialRows,
  initialColumns,
  onInitialRowsChange,
  onInitialColumnsChange,
  onSplitRow,
  onSplitColumn,
  onRemoveRow,
  onRemoveColumn,
  onDeleteGrid,
  deleteGridEnabled,
  splitRowEnabled,
  splitColumnEnabled,
  removeRowEnabled,
  removeColumnEnabled,
  onUndo,
  canUndo,
  onExportPdf,
  isExporting,
  rotationEnabled,
  onRotateCw,
  onRotateCcw,
  onResetRotation,
}: ToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const onPickFile = () => {
    fileInputRef.current?.click();
  };

  const onPickProject = () => {
    projectInputRef.current?.click();
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onOpenFile(file);
    }
  };

  const onProjectFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onLoadProject(file);
    }
  };

  const editorDisabled = !documentOpen;

  return (
    <header className="toolbar">
      <h1 className="toolbar-title">Delineette - PDF Table Grid Drawer</h1>
      <div className="toolbar-actions">
        <button type="button" className="toolbar-button" onClick={onPickFile}>
          Open PDF
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Load project"
          onClick={onPickProject}
        >
          Load project
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Save project"
          disabled={editorDisabled || isSavingProject}
          onClick={onSaveProject}
        >
          Save project
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Export PDF"
          disabled={editorDisabled || isExporting}
          onClick={onExportPdf}
        >
          Export PDF
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="toolbar-file-input"
          onChange={onFileChange}
        />
        <input
          ref={projectInputRef}
          type="file"
          accept=".zip,application/zip"
          className="toolbar-file-input"
          aria-label="Project zip file"
          onChange={onProjectFileChange}
        />
        <span className="toolbar-separator" aria-hidden="true" />
        <button
          type="button"
          className="toolbar-button"
          aria-label="Undo"
          disabled={editorDisabled || !canUndo}
          onClick={onUndo}
        >
          Undo
        </button>
        <span className="toolbar-separator" aria-hidden="true" />
        <div
          className="toolbar-tool-group"
          role="group"
          aria-label="Page rotation"
        >
          <button
            type="button"
            className="toolbar-button"
            aria-label="Rotate 90 degrees clockwise"
            disabled={!rotationEnabled}
            onClick={onRotateCw}
          >
            Rotate CW
          </button>
          <button
            type="button"
            className="toolbar-button"
            aria-label="Rotate 90 degrees counter-clockwise"
            disabled={!rotationEnabled}
            onClick={onRotateCcw}
          >
            Rotate CCW
          </button>
          <button
            type="button"
            className="toolbar-button"
            aria-label="Reset rotation"
            disabled={!rotationEnabled}
            onClick={onResetRotation}
          >
            Reset rotation
          </button>
        </div>
        <span className="toolbar-separator" aria-hidden="true" />
        <div
          className="toolbar-tool-group"
          role="group"
          aria-label="Grid tools"
        >
          <button
            type="button"
            className="toolbar-button"
            aria-label="Select"
            aria-pressed={tool === "select"}
            disabled={editorDisabled}
            onClick={() => onToolChange("select")}
          >
            Select
          </button>
          <button
            type="button"
            className="toolbar-button"
            aria-label="Create grid"
            aria-pressed={tool === "create"}
            disabled={editorDisabled}
            onClick={() => onToolChange("create")}
          >
            Create grid
          </button>
          <button
            type="button"
            className="toolbar-button"
            aria-label="Remove segment"
            aria-pressed={tool === "remove-segment"}
            disabled={editorDisabled}
            onClick={() => onToolChange("remove-segment")}
          >
            Remove segment
          </button>
        </div>
        <span className="toolbar-separator" aria-hidden="true" />
        <label className="toolbar-field">
          <input
            type="checkbox"
            checked={suggestFromText}
            disabled={editorDisabled}
            onChange={(event) => onSuggestFromTextChange(event.target.checked)}
          />
          <span>Suggest from text</span>
        </label>
        <label className="toolbar-field">
          <span className="toolbar-field-label">Rows</span>
          <input
            type="number"
            className="toolbar-number"
            min={1}
            value={initialRows}
            disabled={editorDisabled}
            aria-label="Rows"
            onChange={onInitialRowsChange}
          />
        </label>
        <label className="toolbar-field">
          <span className="toolbar-field-label">Columns</span>
          <input
            type="number"
            className="toolbar-number"
            min={1}
            value={initialColumns}
            disabled={editorDisabled}
            aria-label="Columns"
            onChange={onInitialColumnsChange}
          />
        </label>
        <span className="toolbar-separator" aria-hidden="true" />
        <button
          type="button"
          className="toolbar-button"
          aria-label="Split row"
          disabled={!splitRowEnabled}
          onClick={onSplitRow}
        >
          Split row
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Split column"
          disabled={!splitColumnEnabled}
          onClick={onSplitColumn}
        >
          Split column
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Remove row"
          disabled={!removeRowEnabled}
          onClick={onRemoveRow}
        >
          Remove row
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Remove column"
          disabled={!removeColumnEnabled}
          onClick={onRemoveColumn}
        >
          Remove column
        </button>
        <button
          type="button"
          className="toolbar-button"
          aria-label="Delete grid"
          disabled={!deleteGridEnabled}
          onClick={onDeleteGrid}
        >
          Delete grid
        </button>
        <span className="toolbar-separator" aria-hidden="true" />
        <button
          type="button"
          className="toolbar-button"
          onClick={onZoomOut}
          aria-label="Zoom out"
        >
          −
        </button>
        <span className="toolbar-zoom-label">{formatZoomPercent(scale)}</span>
        <button
          type="button"
          className="toolbar-button"
          onClick={onZoomIn}
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          className="toolbar-button"
          onClick={onFitWidth}
          disabled={!documentOpen}
        >
          Fit width
        </button>
      </div>
    </header>
  );
}
