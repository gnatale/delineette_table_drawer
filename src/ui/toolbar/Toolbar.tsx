import { useRef, type ChangeEvent } from "react";
import {
  FileDown,
  FileSpreadsheet,
  FolderInput,
  FolderOpen,
  PanelLeft,
  Save,
  SlidersHorizontal,
  Undo2,
  UnfoldHorizontal,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import type { GridStyle } from "../../core/types.ts";
import { IconButton } from "../shared/IconButton.tsx";
import { formatZoomPercent } from "../shared/zoom.ts";
import { useOptionsPanel } from "./useOptionsPanel.ts";
import "./Toolbar.css";

const TOOLBAR_ICON_SIZE = 16;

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
  sidebarOpen: boolean;
  onSidebarOpenChange: (open: boolean) => void;
  onUndo: () => void;
  canUndo: boolean;
  style: GridStyle;
  onStyleChange: (style: GridStyle) => void;
  suggestFromText: boolean;
  onSuggestFromTextChange: (enabled: boolean) => void;
  initialRows: number;
  initialColumns: number;
  onInitialRowsChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onInitialColumnsChange: (event: ChangeEvent<HTMLInputElement>) => void;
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
  sidebarOpen,
  onSidebarOpenChange,
  onUndo,
  canUndo,
  style,
  onStyleChange,
  suggestFromText,
  onSuggestFromTextChange,
  initialRows,
  initialColumns,
  onInitialRowsChange,
  onInitialColumnsChange,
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

  const exportBusy = isExportingPdf || isExportingTables;

  return (
    <header className="toolbar">
      <IconButton
        className="toolbar-pages-toggle"
        pressed={sidebarOpen}
        aria-label="Pages"
        aria-pressed={sidebarOpen}
        title="Pages"
        disabled={!documentOpen}
        onClick={() => onSidebarOpenChange(!sidebarOpen)}
      >
        <PanelLeft aria-hidden size={TOOLBAR_ICON_SIZE} />
      </IconButton>
      <h1 className="toolbar-title">Delineette</h1>
      <div className="toolbar-actions">
        <div className="toolbar-group" role="group" aria-label="File">
          <IconButton
            aria-label="Open PDF"
            title="Open PDF"
            onClick={onPickFile}
          >
            <FolderOpen aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label="Load project"
            title="Load project"
            onClick={onPickProject}
          >
            <FolderInput aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label="Save project"
            title="Save project"
            disabled={editorDisabled || isSavingProject}
            onClick={onSaveProject}
          >
            <Save aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <IconButton
            variant="primary"
            aria-label="Export PDF"
            title="Export PDF"
            disabled={editorDisabled || exportBusy}
            onClick={onExportPdf}
          >
            <FileDown aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <IconButton
            aria-label="Export tables"
            title="Export tables to Excel"
            disabled={editorDisabled || exportBusy}
            onClick={onExportTables}
          >
            <FileSpreadsheet aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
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
        <span className="toolbar-separator" aria-hidden="true" />
        <div className="toolbar-group">
          <IconButton
            aria-label="Undo"
            title="Undo (⌘Z)"
            disabled={editorDisabled || !canUndo}
            onClick={onUndo}
            data-undo=""
          >
            <Undo2 aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
        </div>
        <span className="toolbar-separator" aria-hidden="true" />
        <div className="toolbar-options-anchor">
          <button
            type="button"
            ref={optionsToggleRef}
            className={`toolbar-options-button${optionsOpen ? " toolbar-options-button--active" : ""}`}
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
        <div
          className="toolbar-group toolbar-group--zoom"
          role="group"
          aria-label="Zoom"
        >
          <IconButton
            onClick={onZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <ZoomOut aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <span className="toolbar-zoom-label">{formatZoomPercent(scale)}</span>
          <IconButton onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">
            <ZoomIn aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
          <IconButton
            onClick={onFitWidth}
            disabled={!documentOpen}
            aria-label="Fit width"
            title="Fit width"
          >
            <UnfoldHorizontal aria-hidden size={TOOLBAR_ICON_SIZE} />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
