import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

import { editorStateForPageCount } from "./editor/editorSessionState.ts";
import type { OpenedSession } from "./openedSessionTypes.ts";
import { viewSizesForDocument } from "./sessionViewSizes.ts";
import { formatProjectWarnings } from "./bannerMessages.ts";
import type { BannerNotifier } from "./useBanner.ts";
import { LoadPdfError, loadDocument } from "../pdf/index.ts";
import {
  ProjectFileError,
  reconcileProject,
  unpackProjectZip,
} from "../project/index.ts";

type ViewerStatus = "empty" | "loading" | "ready" | "error";

let nextSessionId = 1;

function newSessionId(): number {
  return nextSessionId++;
}

export function useOpenedSession(onOpened: () => void, banner: BannerNotifier) {
  const [status, setStatus] = useState<ViewerStatus>("empty");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [session, setSession] = useState<OpenedSession | null>(null);

  const sourceBytesRef = useRef<Uint8Array | null>(null);
  const documentRef = useRef<PDFDocumentProxy | null>(null);
  /* Bumped on each Open PDF / Load project so async work from an older pick
   * can tell it is stale and skip installSession (only the latest load wins). */
  const loadGenerationRef = useRef(0);

  const destroyDocument = useCallback(() => {
    const current = documentRef.current;
    documentRef.current = null;
    if (current) {
      void current.cleanup();
    }
  }, []);

  useEffect(() => {
    return () => {
      destroyDocument();
    };
  }, [destroyDocument]);

  const installSession = useCallback(
    (
      pdf: PDFDocumentProxy,
      sourceBytes: Uint8Array,
      sourceFileName: string,
      editorState: OpenedSession["editorState"],
      warnings: string[],
    ) => {
      destroyDocument();
      documentRef.current = pdf;
      sourceBytesRef.current = sourceBytes;
      setSession({
        id: newSessionId(),
        sourceFileName,
        document: pdf,
        editorState,
        warnings,
      });
      if (warnings.length > 0) {
        banner.show(formatProjectWarnings(warnings), "warning");
      }
      onOpened();
      setStatus("ready");
    },
    [banner, destroyDocument, onOpened],
  );

  const onOpenFile = useCallback(
    async (file: File) => {
      const generation = loadGenerationRef.current + 1;
      loadGenerationRef.current = generation;

      setStatus("loading");
      setErrorMessage(null);
      destroyDocument();
      setSession(null);

      let ownedCopy: Uint8Array;
      try {
        const bytes = await file.arrayBuffer();
        ownedCopy = new Uint8Array(bytes).slice();
      } catch {
        setStatus("error");
        setErrorMessage("Could not read this file.");
        return;
      }

      if (loadGenerationRef.current !== generation) {
        return;
      }

      try {
        const pdf = await loadDocument(ownedCopy);
        if (loadGenerationRef.current !== generation) {
          void pdf.cleanup();
          return;
        }
        installSession(
          pdf,
          ownedCopy,
          file.name,
          editorStateForPageCount(pdf.numPages),
          [],
        );
      } catch (error: unknown) {
        if (loadGenerationRef.current !== generation) {
          return;
        }
        if (error instanceof LoadPdfError) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage("Could not open this PDF.");
        }
        setStatus("error");
      }
    },
    [destroyDocument, installSession],
  );

  const onLoadProject = useCallback(
    async (file: File) => {
      const generation = loadGenerationRef.current + 1;
      loadGenerationRef.current = generation;

      let zipBytes: Uint8Array;
      try {
        const bytes = await file.arrayBuffer();
        zipBytes = new Uint8Array(bytes).slice();
      } catch {
        banner.show("Could not read this file.", "error");
        return;
      }

      if (loadGenerationRef.current !== generation) {
        return;
      }

      let sourcePdfBytes: Uint8Array;
      let parsed: Awaited<ReturnType<typeof unpackProjectZip>>["parsed"];
      try {
        const unpacked = await unpackProjectZip(zipBytes);
        sourcePdfBytes = unpacked.sourcePdfBytes;
        parsed = unpacked.parsed;
      } catch (error: unknown) {
        if (loadGenerationRef.current !== generation) {
          return;
        }
        if (error instanceof ProjectFileError) {
          banner.show(error.message, "error");
        } else {
          banner.show("Could not load this project.", "error");
        }
        return;
      }

      if (loadGenerationRef.current !== generation) {
        return;
      }

      const hadOpenDocument = documentRef.current !== null;
      if (!hadOpenDocument) {
        setStatus("loading");
      }
      setErrorMessage(null);

      try {
        const pdf = await loadDocument(sourcePdfBytes);
        if (loadGenerationRef.current !== generation) {
          void pdf.cleanup();
          return;
        }
        const viewSizes = await viewSizesForDocument(
          pdf,
          parsed.pageRotationOffsets,
        );
        const { editorState, warnings } = reconcileProject(
          parsed,
          pdf.numPages,
          viewSizes,
        );
        installSession(pdf, sourcePdfBytes, file.name, editorState, warnings);
      } catch (error: unknown) {
        if (loadGenerationRef.current !== generation) {
          return;
        }
        if (error instanceof LoadPdfError) {
          banner.show(error.message, "error");
        } else {
          banner.show("Could not open the PDF in this project.", "error");
        }
        if (!hadOpenDocument) {
          setStatus("empty");
        }
      }
    },
    [banner, installSession],
  );

  const getSourceBytes = useCallback((): Uint8Array | null => {
    return sourceBytesRef.current;
  }, []);

  const document = session?.document ?? null;

  return {
    status,
    errorMessage,
    document,
    session,
    onOpenFile,
    onLoadProject,
    getSourceBytes,
  };
}
