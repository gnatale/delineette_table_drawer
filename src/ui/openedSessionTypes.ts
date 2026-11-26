import type { PDFDocumentProxy } from "pdfjs-dist";

import type { EditorState } from "../core/index.ts";

/**
 * One loaded PDF plus editor snapshot installed together (plain open or project).
 * {@link OpenedSession.id} is bumped only on a successful install, not on every
 * file pick (see `loadGenerationRef` in `useOpenedSession`).
 */
export type OpenedSession = {
  /**
   * Increments each time `installSession` completes (new Open PDF or Load project).
   * Passed to `useEditorSession` so it can reset undo, selection, and history from
   * `editorState` once per open. Document identity alone is not enough: project
   * load must apply PDF and grids in one step without the editor wiping state early.
   */
  id: number;
  /** Browser file name from the Open PDF or Load project pick (export download prefix). */
  sourceFileName: string;
  document: PDFDocumentProxy;
  editorState: EditorState;
  warnings: string[];
};
