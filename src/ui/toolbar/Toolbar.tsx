import { useRef, type ChangeEvent } from "react";

import type { GridStyle } from "../../core/types.ts";
import type { EditorTool } from "../editor/useEditorSession.ts";
import { formatZoomPercent } from "../shared/zoom.ts";
import "./Toolbar.css";

const TOOLS: { mode: EditorTool; label: string; title: string }[] = [
  { mode: "select", label: "Select", title: "Select, move and resize grids" },
  {
    mode: "create",
    label: "Create grid",
    title: "Drag a table bounding box to create a grid",
  },
  {
    mode: "remove-segment",
    label: "Remove segment",
    title: "Click a line to hide it; shift-click a hidden line to restore it",
  },
];

function parseWidth(value: string, fallback: number): number {
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(Math.max(parsed, 0.1), 10);
}

type ToolbarProps = {
  scale: number;
  onOpenFile: (file: File) => void;
  onLoadProject: (file: File) => void;
  onSaveProject: () => void;
  isSavingProject: boolean;
  onExportPdf: () => void;
  isExporting: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitWidth: () => void;
  documentOpen: boolean;
  onUndo: () => void;
  canUndo: boolean;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  style: GridStyle;
  onStyleChange: (style: GridStyle) => void;
  suggestFromText: boolean;
  onSuggestFromTextChange: (enabled: boolean) => void;
  initialRows: number;
  initialColumns: number;
  onInitialRowsChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onInitialColumnsChange: (event: ChangeEvent<HTMLInputElement>) => void;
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
  onExportPdf,
  isExporting,
  onZoomIn,
  onZoomOut,
  onFitWidth,
  documentOpen,
  onUndo,
  canUndo,
  tool,
  onToolChange,
  style,
  onStyleChange,
  suggestFromText,
  onSuggestFromTextChange,
  initialRows,
  initialColumns,
  onInitialRowsChange,
  onInitialColumnsChange,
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
        <span className="toolbar-separator" aria-hidden="true" />
        <button
          type="button"
          className="toolbar-button"
          aria-label="Undo"
          title="Undo (⌘Z)"
          disabled={editorDisabled || !canUndo}
          onClick={onUndo}
          data-undo=""
        >
          Undo
        </button>
        <span className="toolbar-separator" aria-hidden="true" />
        <div className="toolbar-group" role="group" aria-label="Page rotation">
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
          className="toolbar-group"
          role="radiogroup"
          aria-label="Editing tool"
        >
          {TOOLS.map(({ mode, label, title }) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={tool === mode}
              title={title}
              className={`toolbar-button${tool === mode ? " toolbar-button--active" : ""}`}
              onClick={() => onToolChange(mode)}
              disabled={editorDisabled}
              data-tool={mode}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="toolbar-separator" aria-hidden="true" />
        <label className="toolbar-field" title="Line colour for every grid">
          Colour
          <input
            type="color"
            className="toolbar-color"
            value={style.strokeColor}
            disabled={editorDisabled}
            onChange={(event) => {
              onStyleChange({ ...style, strokeColor: event.target.value });
            }}
            data-style-color=""
          />
        </label>
        <label className="toolbar-field" title="Line width in points">
          Width
          <input
            type="number"
            min={0.1}
            max={10}
            step={0.25}
            className="toolbar-number"
            value={style.strokeWidth}
            disabled={editorDisabled}
            onChange={(event) => {
              onStyleChange({
                ...style,
                strokeWidth: parseWidth(event.target.value, style.strokeWidth),
              });
            }}
            data-style-width=""
          />
        </label>
        {tool === "create" && (
          <>
            <span className="toolbar-separator" aria-hidden="true" />
            <label
              className="toolbar-field"
              title="Derive rows and columns from the page text"
            >
              <input
                type="checkbox"
                checked={suggestFromText}
                disabled={editorDisabled}
                onChange={(event) =>
                  onSuggestFromTextChange(event.target.checked)
                }
                data-suggest-toggle=""
              />
              Suggest from text
            </label>
            <label
              className="toolbar-field"
              title="Rows used when suggestion is off or the page has no text"
            >
              Rows
              <input
                type="number"
                min={1}
                max={99}
                className="toolbar-number"
                value={initialRows}
                disabled={editorDisabled}
                aria-label="Rows"
                onChange={onInitialRowsChange}
                data-fallback-rows=""
              />
            </label>
            <label
              className="toolbar-field"
              title="Columns used when suggestion is off or the page has no text"
            >
              Columns
              <input
                type="number"
                min={1}
                max={99}
                className="toolbar-number"
                value={initialColumns}
                disabled={editorDisabled}
                aria-label="Columns"
                onChange={onInitialColumnsChange}
                data-fallback-columns=""
              />
            </label>
          </>
        )}
      </div>
    </header>
  );
}
