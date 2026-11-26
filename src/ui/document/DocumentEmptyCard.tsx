import { Logo } from "../shared/Logo.tsx";
import "./DocumentEmptyCard.css";

type DocumentEmptyCardProps = {
  status: "empty" | "loading" | "error";
  errorMessage: string | null;
  onPickPdf: () => void;
  onPickProject: () => void;
  phoneEditorBlocked?: boolean;
};

/** Centered open/load actions when no document pages are shown. */
export function DocumentEmptyCard({
  status,
  errorMessage,
  onPickPdf,
  onPickProject,
  phoneEditorBlocked = false,
}: DocumentEmptyCardProps) {
  const busy = status === "loading";

  return (
    <div
      className="document-empty"
      /* Keep pan gestures on the scroll container from eating button clicks. */
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="document-empty__card">
        <header className="document-empty__header">
          <Logo variant="hero" />
          <p className="document-empty__tagline">PDF Table Drawer</p>
        </header>
        <div className="document-empty__separator" aria-hidden="true" />
        {busy ? <p className="document-empty__status">Loading…</p> : null}
        {status === "error" && errorMessage ? (
          <p className="document-empty__error" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <div className="document-empty__actions">
          <button
            type="button"
            className="document-empty__button document-empty__button--primary"
            disabled={busy}
            onClick={onPickPdf}
          >
            Open PDF
          </button>
          <button
            type="button"
            className="document-empty__button document-empty__button--secondary"
            disabled={busy}
            onClick={onPickProject}
          >
            Load project
          </button>
        </div>
        <p className="document-empty__footnote">
          Your files stay in this browser.
          {phoneEditorBlocked ? (
            <> Drawing tables needs a computer with a mouse.</>
          ) : null}
        </p>
      </div>
    </div>
  );
}
