import { useRef, type ChangeEvent } from "react";
import {
  FileDown,
  FileSpreadsheet,
  FolderInput,
  FolderOpen,
  MousePointer2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Table2,
  Undo2,
  UnfoldHorizontal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import type { GridStyle } from "../../core/types.ts";
import type { EditorTool } from "../editor/useEditorSession.ts";
import { formatZoomPercent } from "../shared/zoom.ts";
import { useOptionsPanel } from "./useOptionsPanel.ts";
import "./Toolbar.css";

const TOOLBAR_ICON_SIZE = 16;

const TOOLS: {
  mode: EditorTool;
  label: string;
  title: string;
  icon: typeof MousePointer2;
}[] = [
  {
    mode: "select",
    label: "Select",
    title: "Select, move and resize grids",
    icon: MousePointer2,
  },
  {
    mode: "create",
    label: "Create grid",
    title: "Drag a table bounding box to create a grid",
    icon: Table2,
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
  isExportingPdf: boolean;
  onExportTables: () => void;
  isExportingTables: boolean;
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
  isExportingPdf,
  onExportTables,
  isExportingTables,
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
  const optionsToggleRef = useRef<HTMLButtonElement>(null);
  const optionsPanelRef = useRef<HTMLDivElement>(null);
  const {
    isOpen: optionsOpen,
    align: optionsAlign,
    onToggleClick,
  } = useOptionsPanel(editorDisabled, optionsToggleRef, optionsPanelRef);

  return (
    <header className="toolbar">
      <h1 className="toolbar-title">Delineette - PDF Table Grid Drawer</h1>
      <div className="toolbar-actions">
        <div
          className="toolbar-group toolbar-group--segmented"
          role="group"
          aria-label="File"
        >
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Open PDF"
            title="Open PDF"
            onClick={onPickFile}
          >
            <FolderOpen aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Load project"
            title="Load project"
            onClick={onPickProject}
          >
            <FolderInput aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Save project"
            title="Save project"
            disabled={editorDisabled || isSavingProject}
            onClick={onSaveProject}
          >
            <Save aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Export PDF"
            title="Export PDF"
            disabled={editorDisabled || isExportingPdf || isExportingTables}
            onClick={onExportPdf}
          >
            <FileDown aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Export tables"
            title="Export tables to Excel"
            disabled={editorDisabled || isExportingPdf || isExportingTables}
            onClick={onExportTables}
          >
            <FileSpreadsheet aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
        </div>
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
        <div
          className="toolbar-group toolbar-group--segmented"
          role="group"
          aria-label="Zoom"
        >
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            onClick={onZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <ZoomOut aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <span className="toolbar-zoom-label">{formatZoomPercent(scale)}</span>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            onClick={onZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <ZoomIn aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            onClick={onFitWidth}
            disabled={!documentOpen}
            aria-label="Fit width"
            title="Fit width"
          >
            <UnfoldHorizontal aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
        </div>
        <div className="toolbar-group toolbar-group--segmented">
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Undo"
            title="Undo (⌘Z)"
            disabled={editorDisabled || !canUndo}
            onClick={onUndo}
            data-undo=""
          >
            <Undo2 aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
        </div>
        <div
          className="toolbar-group toolbar-group--segmented"
          role="group"
          aria-label="Page rotation"
        >
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Rotate 90 degrees clockwise"
            title="Rotate 90 degrees clockwise"
            disabled={!rotationEnabled}
            onClick={onRotateCw}
          >
            <RotateCw aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Rotate 90 degrees counter-clockwise"
            title="Rotate 90 degrees counter-clockwise"
            disabled={!rotationEnabled}
            onClick={onRotateCcw}
          >
            <RotateCcw aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
          <button
            type="button"
            className="toolbar-button toolbar-button--icon"
            aria-label="Reset rotation"
            title="Reset rotation"
            disabled={!rotationEnabled}
            onClick={onResetRotation}
          >
            <RefreshCw aria-hidden size={TOOLBAR_ICON_SIZE} />
          </button>
        </div>
        <div
          className="toolbar-group toolbar-group--segmented"
          role="radiogroup"
          aria-label="Editing tool"
        >
          {TOOLS.map(({ mode, label, title, icon: ToolIcon }) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={tool === mode}
              title={title}
              className={`toolbar-button toolbar-button--with-icon${tool === mode ? " toolbar-button--active" : ""}`}
              onClick={() => onToolChange(mode)}
              disabled={editorDisabled}
              data-tool={mode}
            >
              <ToolIcon aria-hidden size={TOOLBAR_ICON_SIZE} />
              {label}
            </button>
          ))}
        </div>
        <div className="toolbar-options-anchor">
          <button
            type="button"
            ref={optionsToggleRef}
            className={`toolbar-button toolbar-button--with-icon${optionsOpen ? " toolbar-button--active" : ""}`}
            aria-label="Options"
            title="Grid line and new-grid defaults"
            aria-expanded={optionsOpen}
            aria-haspopup="dialog"
            disabled={editorDisabled}
            onClick={onToggleClick}
            data-options-toggle=""
          >
            <SlidersHorizontal aria-hidden size={TOOLBAR_ICON_SIZE} />
            Options
          </button>
          {optionsOpen ? (
            <div
              ref={optionsPanelRef}
              className={`toolbar-options-panel toolbar-options-panel--${optionsAlign}`}
              role="dialog"
              aria-label="Options"
            >
              <div
                className="toolbar-options-section"
                role="group"
                aria-label="Grid stroke"
              >
                <span className="toolbar-options-heading">Grid stroke</span>
                <label
                  className="toolbar-field toolbar-options-field"
                  title="Line colour for every grid"
                >
                  Colour
                  <input
                    type="color"
                    className="toolbar-color"
                    value={style.strokeColor}
                    disabled={editorDisabled}
                    onChange={(event) => {
                      onStyleChange({
                        ...style,
                        strokeColor: event.target.value,
                      });
                    }}
                    data-style-color=""
                  />
                </label>
                <label
                  className="toolbar-field toolbar-options-field"
                  title="Line width in points"
                >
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
                        strokeWidth: parseWidth(
                          event.target.value,
                          style.strokeWidth,
                        ),
                      });
                    }}
                    data-style-width=""
                  />
                </label>
              </div>
              <div
                className="toolbar-options-section"
                role="group"
                aria-label="New grid"
              >
                <span className="toolbar-options-heading">New grid</span>
                <label
                  className="toolbar-field toolbar-options-field"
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
                  className="toolbar-field toolbar-options-field"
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
                  className="toolbar-field toolbar-options-field"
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
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
