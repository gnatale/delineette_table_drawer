export type PageSelectionState = {
  /** Last plain-clicked page; anchor for shift-range selection. */
  anchorIndex: number;
  selected: ReadonlySet<number>;
};

export function emptyPageSelection(pageCount: number): PageSelectionState {
  return {
    anchorIndex: 0,
    selected: pageCount > 0 ? new Set([0]) : new Set(),
  };
}

export type PageSelectionClick = {
  pageIndex: number;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
};

/**
 * Updates sidebar page selection (rotation targets). Plain click selects one page;
 * shift selects anchor..page; ctrl/meta toggles. Sidebar buttons call this
 * directly; the main view uses the same rules via `selectSinglePage` after a
 * page-background click in Select mode (see overlay `onPageBackgroundSelect`).
 */
export function applyPageSelectionClick(
  state: PageSelectionState,
  pageCount: number,
  click: PageSelectionClick,
): PageSelectionState {
  if (pageCount <= 0 || click.pageIndex < 0 || click.pageIndex >= pageCount) {
    return state;
  }

  const toggle = click.metaKey || click.ctrlKey;

  if (click.shiftKey) {
    const start = Math.min(state.anchorIndex, click.pageIndex);
    const end = Math.max(state.anchorIndex, click.pageIndex);
    const selected = new Set<number>();
    for (let i = start; i <= end; i += 1) {
      selected.add(i);
    }
    return { anchorIndex: state.anchorIndex, selected };
  }

  if (toggle) {
    const selected = new Set(state.selected);
    if (selected.has(click.pageIndex)) {
      selected.delete(click.pageIndex);
    } else {
      selected.add(click.pageIndex);
    }
    return { anchorIndex: click.pageIndex, selected };
  }

  return {
    anchorIndex: click.pageIndex,
    selected: new Set([click.pageIndex]),
  };
}

/** Sorted page indices for rotation batches. */
export function selectedPageIndices(state: PageSelectionState): number[] {
  return [...state.selected].sort((a, b) => a - b);
}
