import type { HTMLAttributes } from "react";

import { LogoMark } from "./LogoMark.tsx";
import "./Logo.css";

type LogoVariant = "toolbar" | "hero";

type LogoProps = {
  variant: LogoVariant;
} & HTMLAttributes<HTMLHeadingElement>;

/**
 * App name as an h1. The `hero` variant is the teal wordmark over a fading
 * thin grid. The `toolbar` variant is the plain teal wordmark, and below 720px
 * it collapses to the D mark while the text stays available to screen readers.
 * (see Logo.css for more details)
 */
export function Logo({ variant, className, ...rest }: LogoProps) {
  const classes = ["logo", `logo--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <h1 className={classes} {...rest}>
      {variant === "toolbar" ? (
        <LogoMark className="logo__mark" size={22} />
      ) : null}
      <span className="logo__text">Delineette</span>
    </h1>
  );
}
