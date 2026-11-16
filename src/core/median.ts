/**
 * Median of a finite numeric sample. Odd length: middle value after sort.
 * Even length: average of the two middle values. `null` when `values` is
 * empty — callers choose a fallback when empty input is impossible.
 */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}
