import { useRef } from "react";
import { CircleHelp, Mail, Play } from "lucide-react";

import { IconButton } from "../shared/IconButton.tsx";
import { SUPPORT_EMAIL, TUTORIAL_URL } from "../shared/supportLinks.ts";
import { useOptionsPanel } from "./useOptionsPanel.ts";

const HELP_ICON_SIZE = 16;

/** Toolbar help button with a popover linking to the tutorial and support. */
export function HelpPanel() {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { isOpen, align, onToggleClick } = useOptionsPanel(
    false,
    toggleRef,
    panelRef,
  );

  return (
    <div className="toolbar-options-anchor toolbar-help-anchor">
      <IconButton
        ref={toggleRef}
        pressed={isOpen}
        aria-label="Help"
        title="Help and contact"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={onToggleClick}
        data-help-toggle=""
      >
        <CircleHelp aria-hidden size={HELP_ICON_SIZE} />
      </IconButton>
      {isOpen ? (
        <div
          ref={panelRef}
          className={`toolbar-options-panel toolbar-help-panel toolbar-options-panel--${align}`}
          role="dialog"
          aria-label="Help"
        >
          <a
            className="toolbar-help-link"
            href={TUTORIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Play aria-hidden size={HELP_ICON_SIZE} />
            Watch the tutorial
          </a>
          <a className="toolbar-help-link" href={`mailto:${SUPPORT_EMAIL}`}>
            <Mail aria-hidden size={HELP_ICON_SIZE} />
            {SUPPORT_EMAIL}
          </a>
          <p className="toolbar-help-note">
            Runs in your browser. Your PDFs are never uploaded or stored.
          </p>
        </div>
      ) : null}
    </div>
  );
}
