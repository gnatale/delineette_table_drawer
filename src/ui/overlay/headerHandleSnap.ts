/** Index into `rowBoundaries` nearest to `y`; ties pick the smaller index. */
export function snapHeaderBoundaryIndex(
  y: number,
  rowBoundaries: readonly number[],
): number {
  if (rowBoundaries.length === 0) {
    return 0;
  }
  let bestIndex = 0;
  let bestDist = Math.abs(y - rowBoundaries[0]!);
  for (let i = 1; i < rowBoundaries.length; i++) {
    const dist = Math.abs(y - rowBoundaries[i]!);
    if (dist < bestDist || (dist === bestDist && i < bestIndex)) {
      bestDist = dist;
      bestIndex = i;
    }
  }
  return bestIndex;
}
