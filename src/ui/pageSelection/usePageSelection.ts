import { useCallback, useState } from "react";

import {
  applyPageSelectionClick,
  emptyPageSelection,
  type PageSelectionState,
} from "./pageSelectionState.ts";

/**
 * Multi-select page list state. Resets when `sessionId` changes (new PDF or project).
 */
export function usePageSelection(sessionId: number | null, pageCount: number) {
  const [boundSessionId, setBoundSessionId] = useState<number | null>(
    sessionId,
  );
  const [state, setState] = useState<PageSelectionState>(() =>
    emptyPageSelection(pageCount),
  );

  if (sessionId !== boundSessionId) {
    setBoundSessionId(sessionId);
    setState(emptyPageSelection(pageCount));
  } else if (pageCount > 0 && state.selected.size === 0 && sessionId !== null) {
    setState(emptyPageSelection(pageCount));
  }

  const onPageClick = useCallback(
    (
      pageIndex: number,
      modifiers: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
    ) => {
      setState((prev) =>
        applyPageSelectionClick(prev, pageCount, {
          pageIndex,
          ...modifiers,
        }),
      );
    },
    [pageCount],
  );

  const selectSinglePage = useCallback(
    (pageIndex: number) => {
      setState((prev) =>
        applyPageSelectionClick(prev, pageCount, {
          pageIndex,
          shiftKey: false,
          metaKey: false,
          ctrlKey: false,
        }),
      );
    },
    [pageCount],
  );

  return { selection: state, onPageClick, selectSinglePage };
}
