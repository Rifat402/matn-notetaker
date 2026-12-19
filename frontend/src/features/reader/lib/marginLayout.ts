export interface MarginItem {
  id: string;
  /** Where the note would like to sit: level with the passage it explains. */
  desiredTop: number;
  height: number;
}

/**
 * Places margin notes as close to their passages as possible without
 * overlapping, the way one writes notes down the margin of a page.
 */
export function stackMarginNotes(items: readonly MarginItem[], gap = 8): Map<string, number> {
  const ordered = [...items].sort((a, b) => a.desiredTop - b.desiredTop);
  const tops = new Map<string, number>();
  let nextFree = Number.NEGATIVE_INFINITY;
  for (const item of ordered) {
    const top = Math.max(item.desiredTop, nextFree);
    tops.set(item.id, top);
    nextFree = top + item.height + gap;
  }
  return tops;
}
