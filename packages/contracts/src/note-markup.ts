/**
 * Formatting in notes, stored as light markers in the note text so search and
 * plain-text views keep working: **bold**, *italic* and __underline__. Markers
 * nest (**bold *and italic***), and a marker without a partner stays as typed.
 */
export const NOTE_MARKERS = { bold: '**', italic: '*', underline: '__' } as const;
export type NoteStyle = keyof typeof NOTE_MARKERS;

export interface NoteRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

type Styles = Pick<NoteRun, NoteStyle>;

/**
 * The leftmost formatted span. At one position the longer marker wins, so
 * "**" is bold rather than two italics. A span's text may not start or end
 * with a space (so "2 * 3 * 4" stays plain), and a single "*" never pairs
 * with half of a "**".
 */
const SPAN = /\*\*(?=\S)([\s\S]*?\S)\*\*|__(?=\S)([\s\S]*?\S)__|\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/;

export function parseNoteMarkup(text: string): NoteRun[] {
  const runs: NoteRun[] = [];
  collect(text, { bold: false, italic: false, underline: false }, runs);
  return runs;
}

function collect(text: string, styles: Styles, runs: NoteRun[]): void {
  let rest = text;
  for (let match = SPAN.exec(rest); match; match = SPAN.exec(rest)) {
    push(rest.slice(0, match.index), styles, runs);
    const [, bold, underline, italic] = match;
    if (bold !== undefined) collect(bold, { ...styles, bold: true }, runs);
    else if (underline !== undefined) collect(underline, { ...styles, underline: true }, runs);
    else collect(italic!, { ...styles, italic: true }, runs);
    rest = rest.slice(match.index + match[0].length);
  }
  push(rest, styles, runs);
}

/** Adds text, joining it to the previous run when that run looks the same. */
function push(text: string, styles: Styles, runs: NoteRun[]): void {
  if (!text) return;
  const last = runs.at(-1);
  if (last && last.bold === styles.bold && last.italic === styles.italic && last.underline === styles.underline) {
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
