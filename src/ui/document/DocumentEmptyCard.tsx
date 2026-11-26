import { Check, Play } from "lucide-react";
import { Logo } from "../shared/Logo.tsx";
import {
  CONTACT_LABEL,
  CONTACT_URL,
  TUTORIAL_URL,
} from "../shared/supportLinks.ts";
import "./DocumentEmptyCard.css";

const PRIVACY_POINTS = [
  "Runs in your browser",
  "Your PDFs are never uploaded or stored",
  "No cookies or analytics",
];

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
        {busy ? <p className="document-empty__status">Loading…</p> : null}
        {status === "error" && errorMessage ? (
          <p className="document-empty__error" role="alert">
            {errorMessage}
          </p>
        ) : null}
        {/* One shrink-wrapped column so the buttons, tutorial link, and list share a left edge. */}
        <div className="document-empty__column">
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
          <a
            className="document-empty__tutorial"
            href={TUTORIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Play size={14} aria-hidden="true" />
            Watch the tutorial
          </a>
          <div
            className="document-empty__separator document-empty__separator--compact"
            aria-hidden="true"
          />
          <ul className="document-empty__privacy">
            {PRIVACY_POINTS.map((point) => (
              <li key={point} className="document-empty__privacy-item">
                <Check size={14} aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="document-empty__footnote">
          Provided &quot;as is&quot;. Please verify the extracted data.
        </p>
        {phoneEditorBlocked ? (
          <p className="document-empty__footnote document-empty__footnote--hint">
            Drawing tables needs a computer with a mouse.
          </p>
        ) : null}
        <p className="document-empty__footnote document-empty__footnote--hint">
          Questions or feedback?{" "}
          <a
            className="document-empty__link"
            href={CONTACT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {CONTACT_LABEL}
          </a>
        </p>
      </div>
    </div>
  );
}
