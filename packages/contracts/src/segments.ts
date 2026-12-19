export interface TextRange {
  id: string;
  startOffset: number;
  endOffset: number;
}

export interface TextSegment {
  start: number;
  end: number;
  text: string;
  /** Ids of every range covering this segment, in the order the ranges were given. */
  rangeIds: string[];
}

/**
 * Cuts text into consecutive segments so that each segment is covered by the
 * same set of ranges. Overlapping highlights then render as nested marks
 * without ever splitting a character twice. Ranges are clipped to the text.
 */
export function segmentText(text: string, ranges: readonly TextRange[]): TextSegment[] {
  const clipped = ranges
    .map((range) => clipRange(range, text.length))
    .filter((range): range is TextRange => range !== null);
  const boundaries = collectBoundaries(text.length, clipped);
  return boundaries.slice(0, -1).map((start, index) => {
    const end = boundaries[index + 1];
    return { start, end, text: text.slice(start, end), rangeIds: idsCovering(clipped, start, end) };
  });
}

function clipRange(range: TextRange, length: number): TextRange | null {
  const startOffset = Math.max(0, Math.min(range.startOffset, length));
  const endOffset = Math.max(0, Math.min(range.endOffset, length));
  return endOffset > startOffset ? { ...range, startOffset, endOffset } : null;
}

function collectBoundaries(length: number, ranges: readonly TextRange[]): number[] {
  const points = new Set<number>([0, length]);
  for (const range of ranges) {
    points.add(range.startOffset);
    points.add(range.endOffset);
  }
  return [...points].sort((a, b) => a - b);
}

function idsCovering(ranges: readonly TextRange[], start: number, end: number): string[] {
  return ranges
    .filter((range) => range.startOffset <= start && range.endOffset >= end)
    .map((range) => range.id);
}
