/** The text box styles that decide where its text wraps, copied onto the mirror. */
const LAYOUT_PROPERTIES = [
  'boxSizing', 'width', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle',
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight',
  'textTransform', 'wordSpacing', 'textIndent', 'tabSize', 'direction',
] as const;

/**
 * How far below the top of a text box the line holding `position` ends, in
 * px, allowing for how far the box is scrolled. A text box cannot say where
 * its caret is, so the text before it is laid out in a hidden copy that wraps
 * the same way, and the end of that copy is measured.
 */
export function caretLineBottom(textarea: HTMLTextAreaElement, position: number): number {
  const style = window.getComputedStyle(textarea);
  const mirror = document.createElement('div');
  for (const property of LAYOUT_PROPERTIES) mirror.style[property] = style[property];
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '-9999px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    height: 'auto',
  });
  mirror.textContent = textarea.value.slice(0, position);
  const marker = document.createElement('span');
  // Something after the caret, so the marker sits on the caret's line.
  marker.textContent = '\u200b';
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  const bottom = marker.offsetTop + marker.offsetHeight;
  mirror.remove();
  return bottom - textarea.scrollTop;
}
