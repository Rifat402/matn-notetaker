export interface TextOffsets {
  startOffset: number;
  endOffset: number;
}

/**
 * Where a DOM selection sits in the plain text of `container`, as character
 * offsets. Marks are nested spans and note markers are CSS pseudo-elements,
 * so the container's text is exactly the page text the offsets refer to.
 */
export function getSelectionOffsets(container: Node, range: Range): TextOffsets | null {
  if (range.collapsed || !container.contains(range.commonAncestorContainer)) return null;
  const before = container.ownerDocument!.createRange();
  before.selectNodeContents(container);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return trimWhitespace(container.textContent ?? '', start, start + range.toString().length);
}

/** Drops whitespace a sloppy selection picked up at either end. */
export function trimWhitespace(text: string, start: number, end: number): TextOffsets | null {
  let startOffset = start;
  let endOffset = end;
  while (startOffset < endOffset && /\s/.test(text[startOffset])) startOffset += 1;
  while (endOffset > startOffset && /\s/.test(text[endOffset - 1])) endOffset -= 1;
  return endOffset > startOffset ? { startOffset, endOffset } : null;
}
