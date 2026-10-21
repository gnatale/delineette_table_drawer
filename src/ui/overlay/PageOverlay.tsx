import type { PageOverlayModel } from "./usePageOverlay.ts";
import "./PageOverlay.css";

type PageOverlayProps = PageOverlayModel;

/** SVG grid overlay aligned to the page canvas view box. */
export function PageOverlay({
  pageIndex,
  viewWidth,
  viewHeight,
  cursorClass,
  stroke,
  activeSegments,
  removedSegments,
  rubberBand,
  selectionChrome,
  pointerHitHighlight,
  pointerHandlers,
}: PageOverlayProps) {
  return (
    <svg
      className={`page-overlay ${cursorClass}`}
      data-page-overlay={pageIndex}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      preserveAspectRatio="none"
      {...pointerHandlers}
    >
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
      {removedSegments.map((segment) => (
        <SegmentLine
          key={segment.key}
          segment={segment}
          stroke={stroke}
          dashed
        />
      ))}
      {selectionChrome && (
        <g data-selection="true" className="page-overlay__selection">
          <rect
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
  );
}

function SegmentLine({
  segment,
  stroke,
  dashed = false,
}: {
  segment: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    removed: boolean;
  };
  stroke: { stroke: string; strokeWidth: number };
  dashed?: boolean;
}) {
  return (
    <line
      x1={segment.x1}
      y1={segment.y1}
      x2={segment.x2}
      y2={segment.y2}
      stroke={stroke.stroke}
      strokeWidth={stroke.strokeWidth}
      data-removed={segment.removed ? "true" : "false"}
      strokeDasharray={dashed ? "4 3" : undefined}
      pointerEvents="none"
    />
  );
}
