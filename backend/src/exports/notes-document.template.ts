import { ANNOTATION_PALETTE, ANNOTATION_COLORS, INK_VIEWBOX, parseNoteMarkup, segmentText } from '@matn/contracts';
import type { ExportAnnotation, ExportBook, ExportDocument, ExportPage } from './export-model.js';
import { escapeHtml } from './html.js';
import { planMargins, type MarginGroup, type MeasuredNote } from './margin-plan.js';
import type { LayoutBox } from './pdf-renderer.js';
import { HONORIFICS_FAMILY, honorificsFontFace } from './honorifics-font.js';

/** A4 with the side margins of the @page rule below: the width the text is set in. */
const PAGE_WIDTH_MM = 210;
const PAGE_SIDE_MARGIN_MM = 16;
const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - 2 * PAGE_SIDE_MARGIN_MM;

/** The two margin strips: a note column and the gap between it and the matn. */
const NOTE_WIDTH_MM = 38;
const NOTE_GAP_MM = 4;
const STRIP_MM = NOTE_WIDTH_MM + NOTE_GAP_MM;
/** Space between two notes stacked on one side. */
const NOTE_SPACING_MM = 2.5;

const PX_PER_MM = 96 / 25.4;
/** One line of matn is about 34px: anchors closer than this share a line, and a note moves margin to be a line nearer. */
const SAME_LINE_TOLERANCE_PX = 8;
const SWITCH_SIDE_THRESHOLD_PX = 34;

export interface RenderOptions {
  /**
   * The draft laid out only to find where notes fall, set at exactly the
   * printed width. It carries `data-measure` markers: `column` for the text
   * width, `anchor:<id>` where each note's passage starts, and `note:<id>`
   * around each note set at margin width, to learn its height.
   */
  measuring?: boolean;
  /** The marked boxes from that draft, used to choose each note's side and gather notes that share a line. */
  measurements?: ReadonlyMap<string, LayoutBox>;
}

/** The complete print document: a cover, then each book's pages and their notes. */
export function renderNotesDocument(document: ExportDocument, options: RenderOptions = {}): string {
  const measuringStyle = options.measuring ? `body{width:${CONTENT_WIDTH_MM}mm}` : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>${escapeHtml(documentTitle(document))}</title>
<style>${honorificsFontFace()}${STYLES}${colorStyles()}${measuringStyle}</style></head>
<body>
${options.measuring ? '<div data-measure="column"></div>' : ''}
${renderCover(document)}
${document.books.map((book) => renderBook(book, document.layout, options)).join('\n')}
${document.books.length === 0 ? '<p class="empty">لا توجد تعليقات مطابقة.</p>' : ''}
</body></html>`;
}

function documentTitle(document: ExportDocument): string {
  return document.books.length === 1 ? `فوائد ${document.books[0].title}` : 'دفتر الفوائد';
}

function renderCover(document: ExportDocument): string {
  const date = document.generatedAt.toISOString().slice(0, 10);
  const filter = document.filterLabel ? `<p class="meta">${escapeHtml(document.filterLabel)}</p>` : '';
  return `<header class="cover">
  <h1>${escapeHtml(documentTitle(document))}</h1>
  <p class="meta">${escapeHtml(document.ownerName)} · ${date}</p>${filter}
</header>`;
}

function renderBook(book: ExportBook, layout: ExportDocument['layout'], options: RenderOptions): string {
  const author = book.authorName ? `<p class="author">${escapeHtml(book.authorName)}</p>` : '';
  const pages = book.pages.map((page) =>
    layout === 'pages' ? renderFullPage(page, options) : renderExcerpts(page),
  );
  return `<section class="book"><h2>${escapeHtml(book.title)}</h2>${author}${pages.join('\n')}</section>`;
}

function renderPageHeading(page: ExportPage): string {
  const parts = [
    page.volume ? `ج${escapeHtml(page.volume)}` : null,
    page.printedPage ? `ص${page.printedPage}` : null,
    `صفحة ${page.pageIndex}`,
  ].filter(Boolean);
  return `<h3 class="page-heading">${parts.join(' · ')}</h3>`;
}

/**
 * Layout "pages": the whole page as marked up in the reader, with each note in
 * a margin beside its passage, as a student writes around a printed matn.
 *
 * The matn keeps a strip free on each side, and the notes are CSS floats placed
 * in the text where their passage starts, so the print engine itself puts each
 * one on the passage's line. Two rules keep them off the matn and off each
 * other: a negative margin moves every note into its strip, which the text
 * never enters (so it takes no room from the lines), and `clear` makes a note
 * that would collide with the one above on its side slide down beneath it.
 * Floats also break across PDF pages natively, and the page grows to hold
 * notes that run past the end of the text.
 *
 * Which side each note takes comes from a measuring draft (see RenderOptions
 * and planMargins). Chromium places the second and later floats that start on
 * one right-to-left line in reverse order, so notes sharing a line and a side
 * go into one margin block, in reading order.
 */
function renderFullPage(page: ExportPage, options: RenderOptions): string {
  const numbered = numberNotes(page.annotations);
  const notes = page.annotations.filter((annotation) => numbered.has(annotation.id));
  const groups = options.measuring ? new Map<string, MarginGroup>() : planPage(notes, options.measurements);
  const byId = new Map(notes.map((note) => [note.id, note]));
  const atStart = (mark: ExportAnnotation): string => {
    if (options.measuring) return `<span class="anchor" data-measure="anchor:${escapeHtml(mark.id)}"></span>`;
    const group = groups.get(mark.id);
    return group ? renderSideNotes(group, byId, numbered) : '';
  };
  const withNotes = numbered.size > 0 ? ' with-margin' : '';
  const probes = options.measuring && notes.length > 0 ? renderNoteProbes(notes, numbered) : '';
  return `<article class="page">${renderPageHeading(page)}
  <div class="matn${withNotes}">${renderMarkedText(page.body, page.annotations, numbered, atStart)}</div>
  ${probes}${renderInk(page.annotations)}</article>`;
}

/** The margin blocks for a page; without measurements every note gets its own block on the left. */
function planPage(
  notes: readonly ExportAnnotation[],
  measurements: ReadonlyMap<string, LayoutBox> | undefined,
): Map<string, MarginGroup> {
  const unplanned = () => new Map(notes.map((note) => [note.id, { side: 'left' as const, ids: [note.id] }]));
  const column = measurements?.get('column');
  if (!measurements || !column) return unplanned();
  const measured: MeasuredNote[] = [];
  for (const note of notes) {
    const anchor = measurements.get(`anchor:${note.id}`);
    const box = measurements.get(`note:${note.id}`);
    if (!anchor || !box) return unplanned();
    measured.push({ id: note.id, top: anchor.top, x: anchor.left, height: box.height });
  }
  return planMargins(measured, {
    columnCenter: column.left + column.width / 2,
    gap: NOTE_SPACING_MM * PX_PER_MM,
    switchThreshold: SWITCH_SIDE_THRESHOLD_PX,
    sameLineTolerance: SAME_LINE_TOLERANCE_PX,
  });
}

/** In the measuring draft, each note set at margin width below the page, so its height can be read. */
function renderNoteProbes(notes: readonly ExportAnnotation[], numbers: ReadonlyMap<string, number>): string {
  const probes = notes.map(
    (note) => `<span class="note-probe" data-measure="note:${escapeHtml(note.id)}">${renderSideNote(note, numbers.get(note.id)!)}</span>`,
  );
  return `<div class="note-probes">${probes.join('')}</div>`;
}

/** Layout "excerpts": only the marked passages, each with its note. */
function renderExcerpts(page: ExportPage): string {
  const items = page.annotations
    .filter((annotation) => annotation.kind !== 'ink')
    .map((annotation) => `<li class="excerpt">${renderQuote(annotation)}${renderNoteBody(annotation)}</li>`);
  return `<article class="page">${renderPageHeading(page)}<ul class="excerpts">${items.join('')}</ul>${renderInk(page.annotations)}</article>`;
}

function numberNotes(annotations: readonly ExportAnnotation[]): Map<string, number> {
  const numbered = annotations.filter((annotation) => annotation.body && annotation.kind !== 'ink');
  return new Map(numbered.map((annotation, index) => [annotation.id, index + 1]));
}

function renderMarkedText(
  body: string,
  annotations: readonly ExportAnnotation[],
  numbers: ReadonlyMap<string, number>,
  atNoteStart: (mark: ExportAnnotation) => string,
): string {
  const ranged = annotations.filter((a) => a.startOffset !== null && a.endOffset !== null);
  const byId = new Map(ranged.map((annotation) => [annotation.id, annotation]));
  const segments = segmentText(
    body,
    ranged.map((a) => ({ id: a.id, startOffset: a.startOffset!, endOffset: a.endOffset! })),
  );
  return segments
    .map((segment) => {
      const marks = segment.rangeIds.map((id) => byId.get(id)!);
      const starting = marks
        .filter((mark) => mark.startOffset === segment.start && numbers.has(mark.id))
        .sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
      const anchors = starting.map(atNoteStart).join('');
      // A note is anchored just after its passage's first word, which lies on the line where the
      // passage visibly starts. Anchored before the word, a passage opening a line would put its
      // note at the end of the line above: the float fits there before the word wraps.
      const split = anchors ? firstWordEnd(body, segment.start, segment.end) : 0;
      const text =
        wrapInMarks(escapeHtml(segment.text.slice(0, split)), marks, split > 0) +
        anchors +
        wrapInMarks(escapeHtml(segment.text.slice(split)), marks, split < segment.text.length);
      const endingNotes = marks.filter((mark) => mark.endOffset === segment.end && numbers.has(mark.id));
      return text + endingNotes.map((mark) => `<sup class="note-ref">${numbers.get(mark.id)}</sup>`).join('');
    })
    .join('');
}

/**
 * Offset within the segment just past its first word, or 0 when the word runs
 * on past the segment (an overlapping mark starts mid-word): a note placed
 * inside a word could break the joining of its Arabic letters.
 */
function firstWordEnd(body: string, start: number, end: number): number {
  const match = /^\s*\S+/.exec(body.slice(start, end));
  if (!match) return 0;
  const wordEnd = start + match[0].length;
  return wordEnd < end || wordEnd >= body.length || /\s/.test(body[wordEnd]) ? wordEnd - start : 0;
}

function wrapInMarks(html: string, marks: readonly ExportAnnotation[], present = true): string {
  if (!present) return '';
  return marks.reduce(
    (inner, mark) => `<span class="mark ${mark.kind} c-${mark.color}">${inner}</span>`,
    html,
  );
}

/** One margin block: the notes whose passages start on one line and share a side, top to bottom in reading order. */
function renderSideNotes(
  group: MarginGroup,
  notes: ReadonlyMap<string, ExportAnnotation>,
  numbers: ReadonlyMap<string, number>,
): string {
  const inner = group.ids.map((id) => renderSideNote(notes.get(id)!, numbers.get(id)!)).join('');
  return `<span class="side-notes ${group.side}">${inner}</span>`;
}

/** A margin note: its number (repeated after the passage in the text), its text and its tags. */
function renderSideNote(annotation: ExportAnnotation, number: number): string {
  const tags = annotation.tags.length
    ? `<span class="tags">${annotation.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join(' ')}</span>`
    : '';
  return `<span class="side-note mark-border c-${annotation.color}" role="note"><span class="side-num">${number}</span> <span class="side-body" dir="auto">${renderNoteText(annotation.body ?? '')}</span>${tags}</span>`;
}

function renderQuote(annotation: ExportAnnotation): string {
  return annotation.quote
    ? `<blockquote class="mark-border c-${annotation.color}">${escapeHtml(annotation.quote)}</blockquote>`
    : '';
}

function renderNoteBody(annotation: ExportAnnotation): string {
  const body = annotation.body ? `<p class="note-body">${renderNoteText(annotation.body)}</p>` : '';
  const tags = annotation.tags.length
    ? `<p class="tags">${annotation.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join(' ')}</p>`
    : '';
  return body + tags;
}

/** A note's text with its bold, italic and underline markers turned into formatting. */
function renderNoteText(body: string): string {
  return parseNoteMarkup(body)
    .map((run) => {
      let html = escapeHtml(run.text);
      if (run.underline) html = `<u>${html}</u>`;
      if (run.italic) html = `<em>${html}</em>`;
      if (run.bold) html = `<strong>${html}</strong>`;
      return html;
    })
    .join('');
}

/** Hand-drawn strokes, redrawn in a sketch box: reflowed print text would not line up with them. */
function renderInk(annotations: readonly ExportAnnotation[]): string {
  const strokes = annotations.filter((annotation) => annotation.inkPath);
  if (strokes.length === 0) return '';
  const paths = strokes
    .map(
      (stroke) =>
        `<path d="${escapeHtml(stroke.inkPath!)}" stroke="${ANNOTATION_PALETTE[stroke.color].ink}" />`,
    )
    .join('');
  return `<figure class="ink"><svg viewBox="0 0 ${INK_VIEWBOX} ${INK_VIEWBOX}" preserveAspectRatio="none">${paths}</svg><figcaption>رسم باليد على الصفحة</figcaption></figure>`;
}

function colorStyles(): string {
  return ANNOTATION_COLORS.map((color) => {
    const { ink, wash } = ANNOTATION_PALETTE[color];
    return `.highlight.c-${color}{background:${wash}}.underline.c-${color},.note.c-${color}{text-decoration-color:${ink}}.mark-border.c-${color}{border-inline-start-color:${ink}}`;
  }).join('');
}

const STYLES = `
@page { size: A4; margin: 18mm ${PAGE_SIDE_MARGIN_MM}mm 20mm; }
* { box-sizing: border-box; }
body { font-family: ${HONORIFICS_FAMILY}, 'Amiri', 'Noto Naskh Arabic', serif; font-size: 13.5pt; line-height: 1.9; color: #1b1b1b; margin: 0; }
.cover { text-align: center; padding: 30mm 0 12mm; border-bottom: 1px solid #c9b88f; margin-bottom: 10mm; }
.cover h1 { font-size: 28pt; margin: 0 0 4mm; }
.meta { color: #6b5d3f; margin: 0; }
.book { break-before: page; }
.book:first-of-type { break-before: auto; }
.book h2 { font-size: 20pt; margin: 0; }
.author { color: #6b5d3f; margin: 0 0 6mm; }
.page { break-inside: avoid-page; margin-bottom: 8mm; }
.page-heading { font-size: 11pt; color: #6b5d3f; border-bottom: 1px dotted #c9b88f; margin: 0 0 3mm; }
.matn { white-space: pre-wrap; text-align: justify; }
.mark.underline { text-decoration-line: underline; text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
.mark.note { text-decoration-line: underline; text-decoration-style: dotted; text-underline-offset: 4px; }
.note-ref { font-size: 8pt; color: #8a3b12; }
/* The margins: the text keeps out of a strip on each side, and the notes float into them. */
.matn.with-margin { display: flow-root; padding: 0 ${STRIP_MM}mm; }
.side-notes, .note-probe {
  width: ${NOTE_WIDTH_MM}mm; display: block;
  white-space: normal; text-align: start; font-size: 9pt; line-height: 1.5; color: #2a2a2a;
}
.side-notes.left { float: left; clear: left; margin-left: -${STRIP_MM}mm; }
.side-notes.right { float: right; clear: right; margin-right: -${STRIP_MM}mm; }
.note-probe .side-note { margin-bottom: 0; }
.side-note {
  display: block; break-inside: avoid; margin-bottom: 2.5mm;
  padding-inline-start: 2mm; border-inline-start: 2px solid #999;
}
.side-num { font-size: 8pt; font-weight: 700; color: #8a3b12; }
.side-body { white-space: pre-wrap; }
.side-note .tags { display: block; margin: 0.5mm 0 0; }
.side-note .tag { font-size: 7.5pt; }
.excerpts { margin: 3mm 0 0; padding-inline-start: 7mm; font-size: 12pt; }
.excerpts { list-style: none; padding: 0; }
blockquote { margin: 0 0 1mm; padding-inline-start: 3mm; border-inline-start: 3px solid #999; color: #333; }
.note-body { margin: 0 0 1mm; white-space: pre-wrap; }
.tags { margin: 0 0 2mm; }
.tag { display: inline-block; font-size: 9pt; border: 1px solid #c9b88f; border-radius: 3px; padding: 0 2mm; }
.ink { margin: 3mm 0; }
.ink svg { width: 60mm; height: 60mm; border: 1px solid #ddd; background: #fffdf6; }
.ink path { fill: none; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.ink figcaption { font-size: 9pt; color: #777; }
.empty { text-align: center; color: #777; }
`;
