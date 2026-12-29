import { INTERNAL_HREF_SOURCE } from './internal-links.js';

/**
 * Formatting in notes, stored as light markers in the note text so search and
 * plain-text views keep working: **bold**, *italic* and __underline__. Markers
 * nest (**bold *and italic***), and a marker without a partner stays as typed.
 * A note may also link to a page, book or notebook of the student's own, as
 * `[label](/books/…/pages/12)`; other links stay as typed.
 */
export const NOTE_MARKERS = { bold: '**', italic: '*', underline: '__' } as const;
export type NoteStyle = keyof typeof NOTE_MARKERS;

export interface NoteRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** The app path this run links to, or null. */
  href: string | null;
}

type Styles = Pick<NoteRun, NoteStyle | 'href'>;

/**
 * The leftmost formatted span. At one position the longer marker wins, so
 * "**" is bold rather than two italics. A span's text may not start or end
 * with a space (so "2 * 3 * 4" stays plain), and a single "*" never pairs
 * with half of a "**".
 */
const SPAN = new RegExp(
  [
    String.raw`\*\*(?=\S)([\s\S]*?\S)\*\*`,
    String.raw`__(?=\S)([\s\S]*?\S)__`,
    String.raw`\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)`,
    // A link's label may not hold brackets or line breaks; it can be formatted inside.
    String.raw`\[([^\[\]\n]+)\]\((${INTERNAL_HREF_SOURCE})\)`,
  ].join('|'),
  'i',
);

export function parseNoteMarkup(text: string): NoteRun[] {
  const runs: NoteRun[] = [];
  collect(text, { bold: false, italic: false, underline: false, href: null }, runs);
  return runs;
}

function collect(text: string, styles: Styles, runs: NoteRun[]): void {
  let rest = text;
  for (let match = SPAN.exec(rest); match; match = SPAN.exec(rest)) {
    push(rest.slice(0, match.index), styles, runs);
    const [, bold, underline, italic, label, href] = match;
    if (bold !== undefined) collect(bold, { ...styles, bold: true }, runs);
    else if (underline !== undefined) collect(underline, { ...styles, underline: true }, runs);
    else if (italic !== undefined) collect(italic, { ...styles, italic: true }, runs);
    // Links do not nest: a link inside a link's label stays as typed.
    else if (styles.href === null) collect(label!, { ...styles, href: href! }, runs);
    else push(match[0], styles, runs);
    rest = rest.slice(match.index + match[0].length);
  }
  push(rest, styles, runs);
}

/** Adds text, joining it to the previous run when that run looks the same. */
function push(text: string, styles: Styles, runs: NoteRun[]): void {
  if (!text) return;
  const last = runs.at(-1);
  if (last && last.bold === styles.bold && last.italic === styles.italic && last.underline === styles.underline && last.href === styles.href) {
    last.text += text;
  } else {
    runs.push({ text, ...styles });
  }
}

/** The note's words without its formatting markers. */
export function stripNoteMarkup(text: string): string {
  return parseNoteMarkup(text)
    .map((run) => run.text)
    .join('');
}
