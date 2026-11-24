import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import {
  dragBoundary,
  MIN_BOUNDARY_GAP_PT,
  suggestGridFromText,
} from "../../core/index.ts";
import type { Grid, Rect, ViewSize } from "../../core/types.ts";
import {
  clientPointToView,
  cssPixelsToViewPoints,
  HIT_TOLERANCE_CSS_PX,
  SELECTION_HANDLE_CSS_PX,
} from "../../pdf/pointer.ts";
import type { ViewPoint } from "../../pdf/viewSpace.ts";
import type { EditorSession } from "../editor/useEditorSession.ts";
import type { TextBoxCache } from "../useTextBoxCache.ts";
import {
  hitTestSelect,
  spanAtPoint,
  type SelectHit,
} from "../editor/hitTest.ts";
import {
  selectionForCellClick,
  selectionRangeFromAnchor,
} from "../editor/gridSelection.ts";
import type { PageFrameData } from "../document/usePageFrame.ts";
import {
  clampCreateRect,
  gridStyleStroke,
  highlightForPointerHit,
  paintSegments,
  selectionChromeForPage,
  type PointerHitHighlight,
} from "./overlayPaint.ts";
import { handleHoverLabel } from "./handleHoverLabel.ts";
import { snapHeaderBoundaryIndex } from "./headerHandleSnap.ts";
import {
  overlayCursorClass,
  type ActiveGestureCursor,
} from "./overlayCursor.ts";

type UsePageOverlayArgs = {
  page: PDFPageProxy;
  frame: PageFrameData;
  scale: number;
  document: PDFDocumentProxy | null;
  session: EditorSession;
  textBoxCache: TextBoxCache;
  spaceHeldRef: RefObject<boolean>;
  /**
   * Select tool only: fired on primary click when the pointer is on the page
   * overlay but {@link hitTestSelect} finds no grid (margins, gaps between
   * grids, or a page with no grids).
   */
  onPageBackgroundSelect?: (pageIndex: number) => void;
};

type GestureState =
  | {
      kind: "create";
      pointerId: number;
      start: ViewPoint;
      scale: number;
    }
  | {
      kind: "move";
      pointerId: number;
      gridId: string;
      startGrid: Grid;
      start: ViewPoint;
      scale: number;
    }
  | {
      kind: "boundary";
      pointerId: number;
      gridId: string;
      startGrid: Grid;
      axis: "column" | "row";
      boundaryIndex: number;
      scale: number;
    }
  | {
      kind: "selection-range";
      pointerId: number;
      gridId: string;
      anchorRowStart: number;
      anchorRowEnd: number;
      anchorColumnStart: number;
      anchorColumnEnd: number;
      scale: number;
    }
  | {
      kind: "header-handle";
      pointerId: number;
      gridId: string;
      startGrid: Grid;
      scale: number;
    };

function viewSizeFromFrame(frame: PageFrameData): ViewSize {
  return { viewWidth: frame.viewWidth, viewHeight: frame.viewHeight };
}

function activeGestureCursor(
  gesture: GestureState | null,
): ActiveGestureCursor | null {
  if (!gesture) {
    return null;
  }
  if (gesture.kind === "move") {
    return { kind: "move" };
  }
  if (gesture.kind === "boundary") {
    return { kind: "boundary", axis: gesture.axis };
  }
  if (gesture.kind === "header-handle") {
    return { kind: "header-handle" };
  }
  return null;
}

function pointFromPointer(
  event: ReactPointerEvent<SVGSVGElement>,
  frame: PageFrameData,
): ViewPoint | null {
  const target = event.currentTarget;
  const { clientWidth, clientHeight } = target;
  if (clientWidth <= 0 || clientHeight <= 0) {
    return null;
  }
  return clientPointToView(
    event.nativeEvent.offsetX,
    event.nativeEvent.offsetY,
    { clientWidth, clientHeight },
    frame.viewport,
    frame.geometry,
    frame.effectiveRotate,
  );
}

function rectLargeEnough(rect: Rect): boolean {
  return (
    rect.xMax - rect.xMin >= MIN_BOUNDARY_GAP_PT &&
    rect.yMax - rect.yMin >= MIN_BOUNDARY_GAP_PT
  );
}

function isOuterTableBoundary(
  axis: "column" | "row",
  boundaryIndex: number,
  grid: Grid,
): boolean {
  const count =
    axis === "row" ? grid.rowBoundaries.length : grid.colBoundaries.length;
  return boundaryIndex === 0 || boundaryIndex === count - 1;
}

function outerBoundaryCoordinateChanged(
  startGrid: Grid,
  current: Grid,
  axis: "column" | "row",
  boundaryIndex: number,
): boolean {
  const startBounds =
    axis === "row" ? startGrid.rowBoundaries : startGrid.colBoundaries;
  const endBounds =
    axis === "row" ? current.rowBoundaries : current.colBoundaries;
  return startBounds[boundaryIndex] !== endBounds[boundaryIndex];
}

/**
 * Pointer gestures and hit-testing for one page overlay. Converts
 * events to view space and delegates edits to the editor session.
 */
export function usePageOverlay({
  page,
  frame,
  scale,
  document,
  session,
  textBoxCache,
  spaceHeldRef,
  onPageBackgroundSelect,
}: UsePageOverlayArgs) {
  const gestureRef = useRef<GestureState | null>(null);
  const [activeGesture, setActiveGesture] =
    useState<ActiveGestureCursor | null>(null);
  const documentRef = useRef(document);
  const sessionRef = useRef(session);

  const assignGesture = useCallback((gesture: GestureState | null) => {
    gestureRef.current = gesture;
    setActiveGesture(activeGestureCursor(gesture));
  }, []);

  useEffect(() => {
    documentRef.current = document;
  }, [document]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  /* Move/boundary drags normally finish on pointer-up (`cancelGesture` →
   * `endGesture`). If this overlay unmounts mid-drag—common when virtualization
   * drops the page from the scroll window—the SVG is gone so pointer-up never
   * runs. Unmount cleanup commits the drag as one undo step instead of leaving
   * `present` stuck in a preview state. Empty deps: do not tie this to
   * `session` object identity (new object every render would clear the gesture
   * on pointer-down). Create-grid rubber bands are not committed here. */
  useEffect(() => {
    return () => {
      const gesture = gestureRef.current;
      if (
        gesture?.kind === "move" ||
        gesture?.kind === "boundary" ||
        gesture?.kind === "header-handle"
      ) {
        sessionRef.current.endGesture();
      }
      assignGesture(null);
    };
  }, [assignGesture]);

  const [pointerHit, setPointerHit] = useState<SelectHit | null>(null);
  const [rubberBand, setRubberBand] = useState<Rect | null>(null);
  const [createPointer, setCreatePointer] = useState<ViewPoint | null>(null);

  const tolerance = useMemo(
    () => cssPixelsToViewPoints(HIT_TOLERANCE_CSS_PX, scale, frame.userUnit),
    [frame.userUnit, scale],
  );

  const handleSize = useMemo(
    () => cssPixelsToViewPoints(SELECTION_HANDLE_CSS_PX, scale, frame.userUnit),
    [frame.userUnit, scale],
  );

  const view = useMemo(() => viewSizeFromFrame(frame), [frame]);

  const releasePointerCapture = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      const el = event.currentTarget;
      if (el.hasPointerCapture(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  const cancelGesture = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      session.endGesture();
      assignGesture(null);
      setRubberBand(null);
      setCreatePointer(null);
      releasePointerCapture(event);
    },
    [assignGesture, releasePointerCapture, session],
  );

  const finishCreate = useCallback(
    async (rect: Rect, generationDocument: PDFDocumentProxy | null) => {
      if (!rectLargeEnough(rect)) {
        return;
      }

      const pageIndex = frame.pageIndex;

      if (session.suggestFromText) {
        const runs = await textBoxCache.getTextRuns({
          page,
          geometry: frame.geometry,
          effectiveRotate: frame.effectiveRotate,
        });
        if (documentRef.current !== generationDocument) {
          /* Document changed while we were waiting for text boxes. */
          return;
        }
        const suggested = suggestGridFromText(runs, rect);
        if (suggested.ok) {
          if (
            session.tryCreateGrid(
              {
                id: session.newGridId(),
                pageIndex,
                colBoundaries: suggested.colBoundaries,
                rowBoundaries: suggested.rowBoundaries,
              },
              view,
            )
          ) {
            session.setTool("select");
          }
          return;
        }
        if (suggested.reason === "bbox_too_small") {
          return;
        }
      }

      if (documentRef.current !== generationDocument) {
        /* Document changed while we were waiting for text boxes. */
        return;
      }
      if (
        session.tryCreateUniformGrid(
          {
            id: session.newGridId(),
            pageIndex,
            rect,
            rows: session.initialRows,
            columns: session.initialColumns,
          },
          view,
        )
      ) {
        session.setTool("select");
      }
    },
    [
      frame.effectiveRotate,
      frame.geometry,
      frame.pageIndex,
      page,
      session,
      textBoxCache,
      view,
    ],
  );

  const finishOuterBoundarySuggest = useCallback(
    async (
      gesture: Extract<GestureState, { kind: "boundary" }>,
      releasedGrid: Grid,
      generationDocument: PDFDocumentProxy | null,
    ) => {
      const generation = session.captureOuterBoundarySuggestGeneration();
      const runs = await textBoxCache.getTextRuns({
        page,
        geometry: frame.geometry,
        effectiveRotate: frame.effectiveRotate,
      });
      if (documentRef.current !== generationDocument) {
        session.endGesture();
        return;
      }
      session.completeOuterBoundaryDragWithSuggestion(
        generation,
        releasedGrid,
        gesture.axis,
        gesture.boundaryIndex,
        runs,
      );
    },
    [frame.effectiveRotate, frame.geometry, page, session, textBoxCache],
  );

  const updatePointerHit = useCallback(
    (point: ViewPoint | null) => {
      if (!point) {
        setPointerHit(null);
        return;
      }
      const { grids } = session.editorState;
      if (session.tool === "create") {
        setPointerHit(null);
        return;
      }
      const pageSelection =
        session.selection &&
        session.editorState.grids.some(
          (grid) =>
            grid.id === session.selection!.gridId &&
            grid.pageIndex === frame.pageIndex,
        )
          ? session.selection
          : null;
      setPointerHit(
        hitTestSelect(
          point,
          grids,
          frame.pageIndex,
          tolerance,
          pageSelection,
          handleSize,
          frame.viewWidth,
          frame.viewHeight,
        ) ?? null,
      );
    },
    [
      frame.pageIndex,
      frame.viewHeight,
      frame.viewWidth,
      handleSize,
      session.editorState,
      session.selection,
      session.tool,
      tolerance,
    ],
  );

  /**
   * Primary-button down on the page SVG. Evaluates cases in order; later steps
   * capture the pointer and call `stopPropagation` so document pan does not run.
   *
   * 1. Non-primary button or Space held — no overlay handling; event bubbles so
   *    `document-scroll` can pan (middle button or Space + primary drag).
   * 2. Canvas not laid out (`point` null) — no-op.
   * 3. Create tool — starts a create gesture and zero-size rubber band; move/up
   *    finish the grid (suggest or uniform).
   * 4. Select tool, no hit — page background click: clears grid selection,
   *    `onPageBackgroundSelect`, releases capture.
   * 5. Select tool, move-handle hit — starts move-grid gesture (one undo on up).
   * 6. Select tool, header-handle hit — starts header-prefix gesture (one undo on up).
   * 7. Select tool, boundary hit — starts boundary-drag gesture from `startGrid`.
   * 8. Select tool, interior hit — sets cell selection and starts range-drag (no undo).
   */
  const onPointerDown = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (event.button !== 0 || spaceHeldRef.current) {
        /* Let pointer events bubble to document-scroll so pan can run
         * (middle button, or Space + primary drag). */
        return;
      }

      const point = pointFromPointer(event, frame);
      if (!point) {
        return;
      }

      const { grids } = session.editorState;

      event.stopPropagation();
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);

      if (session.tool === "create") {
        assignGesture({
          kind: "create",
          pointerId: event.pointerId,
          start: point,
          scale,
        });
        setCreatePointer(point);
        setRubberBand({
          xMin: point.x,
          xMax: point.x,
          yMin: point.y,
          yMax: point.y,
        });
        return;
      }

      const pageSelection =
        session.selection &&
        grids.some(
          (grid) =>
            grid.id === session.selection!.gridId &&
            grid.pageIndex === frame.pageIndex,
        )
          ? session.selection
          : null;

      const hit = hitTestSelect(
        point,
        grids,
        frame.pageIndex,
        tolerance,
        pageSelection,
        handleSize,
        frame.viewWidth,
        frame.viewHeight,
      );
      if (!hit) {
        session.setSelection(null);
        onPageBackgroundSelect?.(frame.pageIndex);
        cancelGesture(event);
        return;
      }

      if (hit.kind === "move-handle") {
        const gridForMove = grids.find((entry) => entry.id === hit.gridId);
        if (!gridForMove) {
          cancelGesture(event);
          return;
        }
        session.beginGesture();
        assignGesture({
          kind: "move",
          pointerId: event.pointerId,
          gridId: hit.gridId,
          startGrid: gridForMove,
          start: point,
          scale,
        });
        return;
      }

      if (hit.kind === "header-handle") {
        const grid = grids.find((entry) => entry.id === hit.gridId);
        if (!grid) {
          cancelGesture(event);
          return;
        }
        session.beginGesture();
        assignGesture({
          kind: "header-handle",
          pointerId: event.pointerId,
          gridId: hit.gridId,
          startGrid: grid,
          scale,
        });
        return;
      }

      if (hit.kind === "boundary") {
        const grid = grids.find((entry) => entry.id === hit.gridId);
        if (!grid) {
          cancelGesture(event);
          return;
        }
        session.beginGesture();
        assignGesture({
          kind: "boundary",
          pointerId: event.pointerId,
          gridId: hit.gridId,
          startGrid: grid,
          axis: hit.axis,
          boundaryIndex: hit.boundaryIndex,
          scale,
        });
        return;
      }

      if (hit.kind === "interior") {
        const grid = grids.find((entry) => entry.id === hit.gridId);
        if (!grid) {
          cancelGesture(event);
          return;
        }
        const anchor = selectionForCellClick(grid, hit.rowSpan, hit.columnSpan);
        session.setSelection(anchor);
        assignGesture({
          kind: "selection-range",
          pointerId: event.pointerId,
          gridId: hit.gridId,
          anchorRowStart: anchor.rowStart,
          anchorRowEnd: anchor.rowEnd,
          anchorColumnStart: anchor.columnStart,
          anchorColumnEnd: anchor.columnEnd,
          scale,
        });
        return;
      }

      cancelGesture(event);
    },
    [
      assignGesture,
      cancelGesture,
      frame,
      onPageBackgroundSelect,
      scale,
      session,
      spaceHeldRef,
      handleSize,
      tolerance,
    ],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      const gesture = gestureRef.current;
      const point = pointFromPointer(event, frame);

      /* Hover or a non-dragging pointer: only update hit highlight, not grid edits. */
      if (!gesture || event.pointerId !== gesture.pointerId) {
        updatePointerHit(point);
        return;
      }

      if (gesture.scale !== scale) {
        /* Pointer scale changed while dragging: cancel gesture. */
        cancelGesture(event);
        return;
      }

      if (gesture.kind === "create") {
        if (!point) {
          return;
        }
        setCreatePointer(point);
        setRubberBand(
          clampCreateRect(
            gesture.start,
            point,
            frame.viewWidth,
            frame.viewHeight,
          ),
        );
        return;
      }

      if (gesture.kind === "selection-range") {
        if (!point) {
          return;
        }
        const grid = session.editorState.grids.find(
          (entry) => entry.id === gesture.gridId,
        );
        if (!grid) {
          return;
        }
        const span =
          spanAtPoint(point, grid) ??
          spanAtPoint(
            {
              x: Math.min(
                Math.max(point.x, grid.colBoundaries[0] + 0.01),
                grid.colBoundaries[grid.colBoundaries.length - 1] - 0.01,
              ),
              y: Math.min(
                Math.max(point.y, grid.rowBoundaries[0] + 0.01),
                grid.rowBoundaries[grid.rowBoundaries.length - 1] - 0.01,
              ),
            },
            grid,
          );
        if (!span) {
          return;
        }
        session.setSelection(
          selectionRangeFromAnchor(
            gesture.gridId,
            {
              rowStart: gesture.anchorRowStart,
              rowEnd: gesture.anchorRowEnd,
              columnStart: gesture.anchorColumnStart,
              columnEnd: gesture.anchorColumnEnd,
            },
            span.rowSpan,
            span.columnSpan,
          ),
        );
        return;
      }

      if (!point) {
        return;
      }

      if (gesture.kind === "move") {
        session.onMoveGrid(
          gesture.gridId,
          gesture.startGrid,
          point.x - gesture.start.x,
          point.y - gesture.start.y,
          view,
        );
        return;
      }

      if (gesture.kind === "header-handle") {
        const headerLength = snapHeaderBoundaryIndex(
          point.y,
          gesture.startGrid.rowBoundaries,
        );
        session.onSetHeaderPrefix(gesture.gridId, headerLength);
        return;
      }

      const newCoordinate = gesture.axis === "column" ? point.x : point.y;
      session.onDragBoundary(
        gesture.gridId,
        gesture.startGrid,
        gesture.axis,
        gesture.boundaryIndex,
        newCoordinate,
        view,
      );
    },
    [cancelGesture, frame, scale, session, updatePointerHit, view],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || event.pointerId !== gesture.pointerId) {
        return;
      }

      if (gesture.kind === "create") {
        const end = pointFromPointer(event, frame) ?? createPointer;
        const rect =
          end &&
          clampCreateRect(
            gesture.start,
            end,
            frame.viewWidth,
            frame.viewHeight,
          );
        if (rect) {
          void finishCreate(rect, documentRef.current);
        }
        cancelGesture(event);
        return;
      }

      if (gesture.kind === "boundary" && session.suggestFromText) {
        const point = pointFromPointer(event, frame);
        /* editorState can still be the pointer-down grid: pointermove previews
         * update history, but that render often has not committed before pointerup. */
        if (
          point &&
          isOuterTableBoundary(
            gesture.axis,
            gesture.boundaryIndex,
            gesture.startGrid,
          )
        ) {
          const coordinate = gesture.axis === "column" ? point.x : point.y;
          const released = dragBoundary(
            gesture.startGrid,
            gesture.axis,
            gesture.boundaryIndex,
            coordinate,
            view,
          );
          if (
            outerBoundaryCoordinateChanged(
              gesture.startGrid,
              released,
              gesture.axis,
              gesture.boundaryIndex,
            )
          ) {
            session.onDragBoundary(
              gesture.gridId,
              gesture.startGrid,
              gesture.axis,
              gesture.boundaryIndex,
              coordinate,
              view,
            );
            const snapshot = gesture;
            assignGesture(null);
            releasePointerCapture(event);
            void finishOuterBoundarySuggest(
              snapshot,
              released,
              documentRef.current,
            );
            return;
          }
        }
      }

      cancelGesture(event);
    },
    [
      assignGesture,
      cancelGesture,
      createPointer,
      finishCreate,
      finishOuterBoundarySuggest,
      frame,
      releasePointerCapture,
      session,
      view,
    ],
  );

  const onPointerLeave = useCallback(() => {
    /* Leave clears hover hit only; an active drag keeps its cursor via activeGesture. */
    if (activeGesture) {
      return;
    }
    setPointerHit(null);
  }, [activeGesture]);

  const activeSegments = useMemo(
    () =>
      paintSegments(
        session.editorState.grids,
        frame.pageIndex,
        session.selection,
      ),
    [frame.pageIndex, session.editorState.grids, session.selection],
  );

  const selectionChrome = useMemo(
    () =>
      selectionChromeForPage(
        session.editorState.grids,
        frame.pageIndex,
        session.selection,
        handleSize,
        frame.viewWidth,
        frame.viewHeight,
      ),
    [
      frame.pageIndex,
      frame.viewHeight,
      frame.viewWidth,
      handleSize,
      session.editorState.grids,
      session.selection,
    ],
  );

  const pointerHitHighlight = useMemo(
    (): PointerHitHighlight =>
      highlightForPointerHit(session.editorState.grids, pointerHit),
    [pointerHit, session.editorState.grids],
  );

  const stroke = gridStyleStroke(session.editorState.style);

  const cursorClass = overlayCursorClass({
    tool: session.tool,
    pointerHit,
    activeGesture,
  });

  const handleLabel = useMemo(
    () =>
      handleHoverLabel({
        pointerHit,
        selectionChrome,
        viewWidth: frame.viewWidth,
        viewHeight: frame.viewHeight,
        gestureActive: activeGesture !== null,
      }),
    [
      activeGesture,
      frame.viewHeight,
      frame.viewWidth,
      pointerHit,
      selectionChrome,
    ],
  );

  return {
    pageIndex: frame.pageIndex,
    viewWidth: frame.viewWidth,
    viewHeight: frame.viewHeight,
    cursorClass,
    handleLabel,
    stroke,
    activeSegments,
    rubberBand,
    selectionChrome,
    pointerHitHighlight,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onPointerLeave,
    },
  };
}

export type PageOverlayModel = ReturnType<typeof usePageOverlay>;
