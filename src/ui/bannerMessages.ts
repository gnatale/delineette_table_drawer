/** Joins project-load warnings for the banner; more than three collapse to a short summary. */
export function formatProjectWarnings(warnings: string[]): string {
  if (warnings.length === 0) {
    return "";
  }
  if (warnings.length <= 3) {
    return warnings.join(" ");
  }
  const extra = warnings.length - 3;
  const extraLabel = extra === 1 ? "warning" : "warnings";
  return `Project load produced ${warnings.length} warnings (including: ${warnings[0]}), and ${extra} more ${extraLabel}.`;
}
