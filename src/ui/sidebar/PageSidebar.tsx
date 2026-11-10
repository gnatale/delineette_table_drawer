import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { QuarterTurn } from "../../pdf/rotation.ts";
import "./PageSidebar.css";

const SIDEBAR_ICON_SIZE = 16;

type PageSidebarProps = {
  pageCount: number;
  pageRotationOffsets: readonly number[];
  selected: ReadonlySet<number>;
  onPageClick: (
    pageIndex: number,
    modifiers: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean },
  ) => void;
};

/** Scrollable page list with multi-select for rotation targets. */
export function PageSidebar({
  pageCount,
  pageRotationOffsets,
  selected,
  onPageClick,
}: PageSidebarProps) {
  const [open, setOpen] = useState(false);

  if (pageCount === 0) {
    return null;
  }

  const toggleLabel = open ? "Hide page list" : "Show page list";

  return (
    <nav
      className={`page-sidebar${open ? " page-sidebar--open" : " page-sidebar--collapsed"}`}
      aria-label="Pages"
    >
      <div className="page-sidebar__header">
        <button
          type="button"
          className="page-sidebar__toggle"
          aria-expanded={open}
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
        >
          {open ? (
            <ChevronLeft aria-hidden size={SIDEBAR_ICON_SIZE} />
          ) : (
            <ChevronRight aria-hidden size={SIDEBAR_ICON_SIZE} />
          )}
        </button>
      </div>
      {open ? (
        <ul className="page-sidebar__list" aria-multiselectable="true">
          {Array.from({ length: pageCount }, (_, pageIndex) => {
            const offset = (pageRotationOffsets[pageIndex] ?? 0) as QuarterTurn;
            const isSelected = selected.has(pageIndex);
            return (
              <li key={pageIndex}>
                <button
                  type="button"
                  className={`page-sidebar__item${isSelected ? " page-sidebar__item--selected" : ""}`}
                  aria-selected={isSelected}
                  onClick={(event) =>
                    onPageClick(pageIndex, {
                      shiftKey: event.shiftKey,
                      metaKey: event.metaKey,
                      ctrlKey: event.ctrlKey,
                    })
                  }
                >
                  <span>Page {pageIndex + 1}</span>
                  {offset !== 0 ? (
                    <span
                      className="page-sidebar__rotation"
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
      ) : null}
    </nav>
  );
}
