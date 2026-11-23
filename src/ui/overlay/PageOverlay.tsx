import type { PageOverlayModel } from "./usePageOverlay.ts";
import "./PageOverlay.css";

type PageOverlayProps = PageOverlayModel;

/** Grid overlay for one page: SVG lines on the canvas, plus hover labels on the grips. */
export function PageOverlay({
  pageIndex,
  viewWidth,
  viewHeight,
  cursorClass,
  stroke,
  activeSegments,
  rubberBand,
  selectionChrome,
  pointerHitHighlight,
  handleLabel,
  pointerHandlers,
}: PageOverlayProps) {
  return (
    <>
      <svg
        className={`page-overlay ${cursorClass}`}
        data-page-overlay={pageIndex}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        preserveAspectRatio="none"
        {...pointerHandlers}
      >
        {selectionChrome?.headerBand && (
          <rect
            className="page-overlay__header-band"
            data-header-band="true"
            x={selectionChrome.headerBand.xMin}
            y={selectionChrome.headerBand.yMin}
            width={
              selectionChrome.headerBand.xMax - selectionChrome.headerBand.xMin
            }
            height={
              selectionChrome.headerBand.yMax - selectionChrome.headerBand.yMin
            }
          />
        )}
        {rubberBand && (
          <rect
            className="page-overlay__rubber-band"
            x={rubberBand.xMin}
            y={rubberBand.yMin}
            width={rubberBand.xMax - rubberBand.xMin}
            height={rubberBand.yMax - rubberBand.yMin}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {activeSegments.map((segment) => (
          <SegmentLine key={segment.key} segment={segment} stroke={stroke} />
        ))}
        {selectionChrome && (
          <g data-selection="true" className="page-overlay__selection">
            {selectionChrome.cellRect && (
              <rect
                className="page-overlay__selection-cell"
                x={selectionChrome.cellRect.xMin}
                y={selectionChrome.cellRect.yMin}
                width={
                  selectionChrome.cellRect.xMax - selectionChrome.cellRect.xMin
                }
                height={
                  selectionChrome.cellRect.yMax - selectionChrome.cellRect.yMin
                }
              />
            )}
            <rect
              className="page-overlay__selection-bbox"
              x={selectionChrome.xMin}
              y={selectionChrome.yMin}
              width={selectionChrome.xMax - selectionChrome.xMin}
              height={selectionChrome.yMax - selectionChrome.yMin}
              vectorEffect="non-scaling-stroke"
            />
            {selectionChrome.columnTicks.map((tick, index) => (
              <line
                key={`c-${index}`}
                x1={tick.x}
                y1={tick.y1}
                x2={tick.x}
                y2={tick.y2}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {selectionChrome.rowTicks.map((tick, index) => (
              <line
                key={`r-${index}`}
                x1={tick.x1}
                y1={tick.y}
                x2={tick.x2}
                y2={tick.y}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {selectionChrome.selectionHandle && (
              <rect
                className="page-overlay__selection-handle"
                x={
                  selectionChrome.selectionHandle.x -
                  selectionChrome.selectionHandle.size
                }
                y={
                  selectionChrome.selectionHandle.y -
                  selectionChrome.selectionHandle.size
                }
                width={selectionChrome.selectionHandle.size}
                height={selectionChrome.selectionHandle.size}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {selectionChrome.headerHandle && (
              <rect
                className="page-overlay__header-handle"
                data-header-handle="true"
                data-header-prefix={selectionChrome.headerHandle.prefix}
                x={selectionChrome.headerHandle.xMin}
                y={
                  selectionChrome.headerHandle.y -
                  selectionChrome.headerHandle.thickness / 2
                }
                width={
                  selectionChrome.headerHandle.xMax -
                  selectionChrome.headerHandle.xMin
                }
                height={selectionChrome.headerHandle.thickness}
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        )}
        {pointerHitHighlight && (
          <line
            className="page-overlay__pointer-hit"
            x1={pointerHitHighlight.x1}
            y1={pointerHitHighlight.y1}
            x2={pointerHitHighlight.x2}
            y2={pointerHitHighlight.y2}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {handleLabel && (
        <div
          key={handleLabel.kind}
          className="page-overlay__handle-label"
          style={{
            left: `${handleLabel.leftPercent}%`,
            top: `${handleLabel.topPercent}%`,
          }}
          role="tooltip"
          data-handle-label={handleLabel.kind}
        >
          {handleLabel.text}
        </div>
      )}
    </>
  );
}

const SELECTED_CELL_STROKE = "var(--color-accent)";
const SELECTED_CELL_STROKE_WIDTH = 2;

function SegmentLine({
  segment,
  stroke,
}: {
  segment: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    selectedCellEdge: boolean;
  };
  stroke: { stroke: string; strokeWidth: number };
}) {
  const highlight = segment.selectedCellEdge;
  return (
    <line
      x1={segment.x1}
      y1={segment.y1}
      x2={segment.x2}
      y2={segment.y2}
      stroke={highlight ? SELECTED_CELL_STROKE : stroke.stroke}
      strokeWidth={
        highlight
          ? Math.max(stroke.strokeWidth, SELECTED_CELL_STROKE_WIDTH)
          : stroke.strokeWidth
      }
      data-selected-cell-edge={highlight ? "true" : undefined}
      pointerEvents="none"
    />
  );
}
