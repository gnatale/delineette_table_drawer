import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

import "./IconButton.css";

type IconButtonVariant = "default" | "primary" | "danger";

type IconButtonProps = {
  /** Icon graphic; keep `aria-hidden` on Lucide icons in the parent. */
  children: ReactNode;
  variant?: IconButtonVariant;
  /** When true, renders the pressed toggle style (e.g. sidebar open). */
  pressed?: boolean;
  /** Forwarded to the `<button>` (React 19 passes `ref` as a normal prop). */
  ref?: Ref<HTMLButtonElement>;
} & ButtonHTMLAttributes<HTMLButtonElement>;

/** Square 32px icon control shared by the toolbar, sidebar, and grid panel. */
export function IconButton({
  children,
  variant = "default",
  pressed = false,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const classes = [
    "icon-button",
    variant !== "default" ? `icon-button--${variant}` : "",
    pressed ? "icon-button--pressed" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
