import type { TextEdit } from '../../../shared/lib/textEdit';

export type LineStyle = 'heading' | 'bullet' | 'numbered' | 'quote';

/** How each style starts a line in Markdown, and the prefix it adds to the nth line. */
const LINE_STYLES: Record<LineStyle, { pattern: RegExp; prefix: (index: number) => string }> = {
  heading: { pattern: /^#{1,6} /, prefix: () => '## ' },
  bullet: { pattern: /^[-*+] /, prefix: () => '- ' },
  numbered: { pattern: /^\d+[.)] /, prefix: (index) => `${index + 1}. ` },
  quote: { pattern: /^> ?/, prefix: () => '> ' },
};

export const LINE_BUTTONS: ReadonlyArray<{ style: LineStyle; label: string; glyph: string }> = [
  { style: 'heading', label: 'Heading', glyph: 'H' },
  { style: 'bullet', label: 'Bulleted list', glyph: '•' },
  { style: 'numbered', label: 'Numbered list', glyph: '1.' },
  { style: 'quote', label: 'Quote', glyph: '❝' },
];

/**
 * Starts every line the selection touches with a style's Markdown prefix, or
 * takes the prefix off when every one of them already has it. Blank lines in
 * a selection of several are left alone. The selection keeps covering the
 * same text.
 */
export function toggleLineStyle(edit: TextEdit, style: LineStyle): TextEdit {
  const { value, selectionStart, selectionEnd } = edit;
  const { pattern, prefix } = LINE_STYLES[style];
  const blockStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
  // A selection ending just after a line break does not take in the next line.
  const last = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n' ? selectionEnd - 1 : selectionEnd;
  const lineEnd = value.indexOf('\n', last);
  const blockEnd = lineEnd === -1 ? value.length : lineEnd;
  const lines = value.slice(blockStart, blockEnd).split('\n');
  const styled = (line: string) => lines.length === 1 || line.trim() !== '';
  const removing = lines.filter(styled).every((line) => pattern.test(line));

  const changes: Array<{ at: number; removed: number; added: number }> = [];
  let at = blockStart;
  let counter = 0;
  const nextLines = lines.map((line) => {
    const existing = line.match(pattern)?.[0] ?? '';
    const added = removing || !styled(line) ? '' : prefix(counter++);
    const removed = removing || added ? existing.length : 0;
    changes.push({ at, removed, added: added.length });
    at += line.length + 1;
    return added + line.slice(removed);
  });

  /** Where a position in the old text ends up in the new one. */
  const map = (position: number) => {
    let shift = 0;
    for (const change of changes) {
      if (position < change.at) break;
      shift += change.added - Math.min(change.removed, position - change.at);
    }
    return position + shift;
  };
  return {
    value: value.slice(0, blockStart) + nextLines.join('\n') + value.slice(blockEnd),
    selectionStart: map(selectionStart),
    selectionEnd: map(selectionEnd),
  };
}
