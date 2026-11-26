import { useCallback, useState } from "react";

import type { EditorState } from "../core/index.ts";
import { buildProjectZip, ProjectFileError } from "../project/index.ts";
import { exportFileName } from "./exportFileName.ts";
import type { BannerNotifier } from "./useBanner.ts";

function downloadBytes(
  bytes: Uint8Array,
  fileName: string,
  mime: string,
): void {
  const blob = new Blob([bytes.slice()], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Builds a project zip from source bytes and editor state, then downloads it. */
export function useProjectSave(
  getSourceBytes: () => Uint8Array | null,
  editorState: EditorState,
  documentOpen: boolean,
  sourceFileName: string | null | undefined,
  banner: BannerNotifier,
) {
  const [isSaving, setIsSaving] = useState(false);

  const onSaveProject = useCallback(async () => {
    if (!documentOpen) {
      return;
    }
    const sourcePdfBytes = getSourceBytes();
    if (!sourcePdfBytes) {
      banner.show("No PDF is loaded.", "error");
      return;
    }

    banner.clear();
    setIsSaving(true);
    try {
      const zipBytes = await buildProjectZip(sourcePdfBytes, editorState);
      downloadBytes(
        zipBytes,
        exportFileName(sourceFileName, "project"),
        "application/zip",
      );
    } catch (error: unknown) {
      if (error instanceof ProjectFileError) {
        banner.show(error.message, "error");
      } else {
        banner.show("Could not save this project.", "error");
      }
    } finally {
      setIsSaving(false);
    }
  }, [banner, documentOpen, editorState, getSourceBytes, sourceFileName]);

  return { onSaveProject, isSaving };
}
