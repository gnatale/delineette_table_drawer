import type { QuarterTurn } from "../../pdf/rotation.ts";
import "./PageSidebar.css";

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
  if (pageCount === 0) {
    return null;
  }

  return (
    <nav className="page-sidebar" aria-label="Pages">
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
    </nav>
  );
}
