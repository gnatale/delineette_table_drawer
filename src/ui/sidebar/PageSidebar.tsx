import { RefreshCw, RotateCcw, RotateCw } from "lucide-react";

import type { QuarterTurn } from "../../pdf/rotation.ts";
import { IconButton } from "../shared/IconButton.tsx";
import "./PageSidebar.css";

const SIDEBAR_ICON_SIZE = 16;

const ROTATION_TOOLTIP =
  "Grids on the rotated pages are removed. Undo restores them.";

type PageSidebarProps = {
  pageCount: number;
  pageRotationOffsets: readonly number[];
  selected: ReadonlySet<number>;
  /** Page nearest the viewport top while scrolling; does not affect selection. */
  currentPageIndex: number;
  onPageClick: (
    pageIndex: number,
    modifiers: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  ) => void;
  rotationEnabled: boolean;
  onRotateCw: () => void;
  onRotateCcw: () => void;
  onResetRotation: () => void;
};

/** Scrollable page list with multi-select and rotation controls in a sticky header. */
export function PageSidebar({
  pageCount,
  pageRotationOffsets,
  selected,
  currentPageIndex,
  onPageClick,
  rotationEnabled,
  onRotateCw,
  onRotateCcw,
  onResetRotation,
}: PageSidebarProps) {
  if (pageCount === 0) {
    return null;
  }

  return (
    <nav className="page-sidebar" aria-label="Pages">
      <div className="page-sidebar__header">
        <IconButton
          aria-label="Rotate 90 degrees counter-clockwise"
          title={`Rotate 90 degrees counter-clockwise. ${ROTATION_TOOLTIP}`}
          disabled={!rotationEnabled}
          onClick={onRotateCcw}
        >
          <RotateCcw aria-hidden size={SIDEBAR_ICON_SIZE} />
        </IconButton>
        <IconButton
          aria-label="Rotate 90 degrees clockwise"
          title={`Rotate 90 degrees clockwise. ${ROTATION_TOOLTIP}`}
          disabled={!rotationEnabled}
          onClick={onRotateCw}
        >
          <RotateCw aria-hidden size={SIDEBAR_ICON_SIZE} />
        </IconButton>
        <IconButton
          aria-label="Reset rotation"
          title={`Reset rotation. ${ROTATION_TOOLTIP}`}
          disabled={!rotationEnabled}
          onClick={onResetRotation}
        >
          <RefreshCw aria-hidden size={SIDEBAR_ICON_SIZE} />
        </IconButton>
      </div>
      <ul className="page-sidebar__list" aria-multiselectable="true">
        {Array.from({ length: pageCount }, (_, pageIndex) => {
          const offset = (pageRotationOffsets[pageIndex] ?? 0) as QuarterTurn;
          const isSelected = selected.has(pageIndex);
          const isCurrent = pageIndex === currentPageIndex;
          const classNames = [
            "page-sidebar__item",
            isSelected ? "page-sidebar__item--selected" : "",
            isCurrent ? "page-sidebar__item--current" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li key={pageIndex}>
              <button
                type="button"
                className={classNames}
                aria-selected={isSelected}
                aria-label={`Page ${pageIndex + 1}`}
                onClick={(event) =>
                  onPageClick(pageIndex, {
                    shiftKey: event.shiftKey,
                    metaKey: event.metaKey,
                    ctrlKey: event.ctrlKey,
                  })
                }
              >
                <span className="page-sidebar__label">
                  Page {pageIndex + 1}
                </span>
                {offset !== 0 ? (
                  <span
                    className="page-sidebar__badge"
                    title={`Rotation correction ${offset}°`}
                  >
                    {offset}°
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
