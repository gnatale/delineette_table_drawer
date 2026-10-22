import { useEffect } from "react";

import { isTextEntryTarget } from "../document/panGesture.ts";

type UseEditorUndoShortcutOptions = {
  onUndo: () => void;
  canUndo: boolean;
  documentOpen: boolean;
};

/** Window listener for Undo (Ctrl/Cmd+Z). Ignores text fields and Shift+Z (no redo). */
export function useEditorUndoShortcut({
  onUndo,
  canUndo,
  documentOpen,
}: UseEditorUndoShortcutOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!documentOpen || !canUndo) {
        return;
      }
      if (isTextEntryTarget(event.target)) {
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey) {
        return;
      }
      if (event.code !== "KeyZ") {
        return;
      }
      event.preventDefault();
      onUndo();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onUndo, canUndo, documentOpen]);
}
