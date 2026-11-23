import { useCallback, useRef, type ChangeEvent } from "react";

/** Hidden PDF and project file inputs shared by the toolbar and the empty-state card. */
export function useFilePickers(
  onOpenFile: (file: File) => void,
  onLoadProject: (file: File) => void,
) {
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const onPickPdf = useCallback(() => {
    pdfInputRef.current?.click();
  }, []);

  const onPickProject = useCallback(() => {
    projectInputRef.current?.click();
  }, []);

  const onPdfChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        onOpenFile(file);
      }
    },
    [onOpenFile],
  );

  const onProjectChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        onLoadProject(file);
      }
    },
    [onLoadProject],
  );

  return {
    pdfInputRef,
    projectInputRef,
    onPickPdf,
    onPickProject,
    onPdfChange,
    onProjectChange,
  };
}
