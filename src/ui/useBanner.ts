import { useCallback, useRef, useState } from "react";

export type BannerTone = "error" | "warning" | "notice";

export type BannerMessage = {
  text: string;
  tone: BannerTone;
};

export type BannerNotifier = {
  show: (text: string, tone: BannerTone) => void;
  clear: () => void;
};

/**
 * Single dismissible banner slot. `show` replaces the current message. Dismissed
 * warning text is not shown again until the message text changes.
 */
export function useBanner() {
  const [message, setMessage] = useState<BannerMessage | null>(null);
  const dismissedWarningTextRef = useRef<string | null>(null);

  const show = useCallback((text: string, tone: BannerTone) => {
    if (tone === "warning" && dismissedWarningTextRef.current === text) {
      return;
    }
    setMessage({ text, tone });
  }, []);

  const clear = useCallback(() => {
    setMessage(null);
  }, []);

  const dismiss = useCallback(() => {
    setMessage((current) => {
      if (current?.tone === "warning") {
        dismissedWarningTextRef.current = current.text;
      }
      return null;
    });
  }, []);

  const notifier: BannerNotifier = { show, clear };

  return { message, dismiss, notifier };
}
