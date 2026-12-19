import { ANNOTATION_PALETTE, type AnnotationDto } from '@matn/contracts';
import type { CSSProperties } from 'react';

/**
 * How a run of text looks under the annotations covering it: the most recent
 * highlighter on top, and one underline (solid, or dotted for a note).
 */
export function markAppearance(covering: readonly AnnotationDto[]): { className: string; style: CSSProperties } {
  const highlight = covering.findLast((a) => a.kind === 'highlight');
  const line = covering.findLast((a) => a.kind === 'underline' || a.kind === 'note');
  const classes = ['mark'];
  const style: CSSProperties = {};
  if (highlight) {
    classes.push('mark-highlight');
    style.backgroundColor = ANNOTATION_PALETTE[highlight.color].wash;
  }
  if (line) {
    classes.push(line.kind === 'note' ? 'mark-note' : 'mark-underline');
    style.textDecorationColor = ANNOTATION_PALETTE[line.color].ink;
  }
  return { className: classes.join(' '), style };
}
