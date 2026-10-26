import { useEffect, useRef } from "react";
import type { PDFPageProxy } from "pdfjs-dist";

import { isRenderingCancelled } from "../../pdf/renderCancelled.ts";
import { renderPageToCanvas } from "../../pdf/index.ts";
import "./PageCanvas.css";

type PageCanvasProps = {
  page: PDFPageProxy;
  scale: number;
  /** Viewport rotation in degrees (PDF /Rotate plus user offset). */
  rotation: number;
};

/**
 * One PDF page as a `<canvas>`. Re-renders when `page` or `scale` changes.
 * pdf.js `page.render()` is asynchronous (often hundreds of ms per page), while
 * zoom can change again immediately (wheel, buttons, fit width), so a prior task
 * may still be running when deps change. Effect cleanup cancels that task
 * (unmount or before the next run) so an older, slower render never finishes
 * after a newer scale or document. Waits for the prior task to settle before
 * starting another render on this canvas so pdf.js does not reject simultaneous
 * renders of the same page.
 */
export function PageCanvas({ page, scale, rotation }: PageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inflightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    let disposed = false;
    let activeHandle: ReturnType<typeof renderPageToCanvas> | null = null;

    void (async () => {
      if (inflightRef.current) {
        await inflightRef.current.catch(() => undefined);
      }
      if (disposed) {
        return;
      }

      activeHandle = renderPageToCanvas({ page, canvas, scale, rotation });
      const tracked = activeHandle.done
        .then(() => undefined)
        .catch((error: unknown) => {
          if (!isRenderingCancelled(error)) {
            console.error("Page render failed", error);
          }
        });
      inflightRef.current = tracked;
      try {
        await tracked;
      } finally {
        if (inflightRef.current === tracked) {
          inflightRef.current = null;
        }
      }
    })();

    return () => {
      disposed = true;
      activeHandle?.cancel();
    };
  }, [page, rotation, scale]);

  return (
    <canvas
      ref={canvasRef}
      className="page-canvas"
      data-page-number={page.pageNumber}
    />
  );
}
