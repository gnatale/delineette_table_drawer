import { X } from "lucide-react";

import type { BannerMessage } from "./useBanner.ts";
import { IconButton } from "./shared/IconButton.tsx";
import "./AppBanner.css";

type AppBannerProps = {
  message: BannerMessage | null;
  onDismiss: () => void;
};

/** One tone-styled status bar between the toolbar and document area. */
export function AppBanner({ message, onDismiss }: AppBannerProps) {
  if (!message) {
    return null;
  }

  const role = message.tone === "error" ? "alert" : "status";

  return (
    <div className={`app-banner app-banner--${message.tone}`} role={role}>
      <p className="app-banner__text">{message.text}</p>
      <IconButton
        className="app-banner__dismiss"
        aria-label="Dismiss"
        title="Dismiss"
        onClick={onDismiss}
      >
        <X aria-hidden size={16} />
      </IconButton>
    </div>
  );
}
