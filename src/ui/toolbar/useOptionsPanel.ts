import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject,
} from "react";

import {
  optionsPanelAlign,
  type OptionsPanelAlign,
} from "./optionsPanelAlign.ts";

type UseOptionsPanelResult = {
  isOpen: boolean;
  align: OptionsPanelAlign;
  onToggleClick: () => void;
};

/** Toggle, Escape, and outside-pointer close for the toolbar options popover. */
export function useOptionsPanel(
  disabled: boolean,
  toggleButtonRef: RefObject<HTMLButtonElement | null>,
  panelRef: RefObject<HTMLDivElement | null>,
): UseOptionsPanelResult {
  const [isOpen, setIsOpen] = useState(false);
  const [align, setAlign] = useState<OptionsPanelAlign>("left");

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const onToggleClick = useCallback(() => {
    if (disabled) {
      return;
    }
    setIsOpen((open) => !open);
  }, [disabled]);

  const panelVisible = isOpen && !disabled;

  useLayoutEffect(() => {
    if (!panelVisible) {
      return;
    }
    const button = toggleButtonRef.current;
    const panel = panelRef.current;
    if (!button || !panel) {
      return;
    }

    const updateAlign = () => {
      const rect = button.getBoundingClientRect();
      setAlign(
        optionsPanelAlign({
          anchorLeft: rect.left,
          anchorWidth: rect.width,
          panelWidth: panel.offsetWidth,
          viewportWidth: window.innerWidth,
        }),
      );
    };
    updateAlign();

    const observer = new ResizeObserver(updateAlign);
    observer.observe(panel);
    window.addEventListener("resize", updateAlign);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateAlign);
    };
  }, [panelVisible, toggleButtonRef, panelRef]);

  useEffect(() => {
    if (!panelVisible) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (
        toggleButtonRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [panelVisible, close, toggleButtonRef, panelRef]);

  return {
    isOpen: panelVisible,
    align,
    onToggleClick,
  };
}
