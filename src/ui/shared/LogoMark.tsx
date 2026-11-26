type LogoMarkProps = {
  size: number;
  className?: string;
};

/** Squared-bowl D on a rounded teal square with a thin grid behind it; artwork matches public/favicon.svg. */
export function LogoMark({ size, className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="7" fill="var(--color-accent)" />
      {/* Grid lines sit at 8, 16, 24 so they stay clear of the rounded corners without a clip path. */}
      <path
        d="M8 0v32M16 0v32M24 0v32M0 8h32M0 16h32M0 24h32"
        stroke="#5fa8a0"
        strokeWidth="1"
      />
      <path
        fill="var(--color-on-accent)"
        fillRule="evenodd"
        d="M7 6h11a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7H7zM12 11v10h6a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2z"
      />
    </svg>
  );
}
