import { ANNOTATION_PALETTE, ANNOTATION_COLORS, INK_VIEWBOX, segmentText } from '@matn/contracts';
import type { ExportAnnotation, ExportBook, ExportDocument, ExportPage } from './export-model.js';
import { escapeHtml } from './html.js';

/** The complete print document: a cover, then each book's pages and their notes. */
export function renderNotesDocument(document: ExportDocument): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>${escapeHtml(documentTitle(document))}</title>
<style>${STYLES}${colorStyles()}</style></head>
<body>
${renderCover(document)}
${document.books.map((book) => renderBook(book, document.layout)).join('\n')}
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

function renderBook(book: ExportBook, layout: ExportDocument['layout']): string {
  const author = book.authorName ? `<p class="author">${escapeHtml(book.authorName)}</p>` : '';
  const pages = book.pages.map((page) =>
    layout === 'pages' ? renderFullPage(page) : renderExcerpts(page),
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

/** Layout "pages": the whole page as marked up in the reader, with numbered notes beneath. */
function renderFullPage(page: ExportPage): string {
  const numbered = numberNotes(page.annotations);
  return `<article class="page">${renderPageHeading(page)}
  <div class="matn">${renderMarkedText(page.body, page.annotations, numbered)}</div>
  ${renderNoteList(page.annotations, numbered)}${renderInk(page.annotations)}</article>`;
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
      const text = wrapInMarks(escapeHtml(segment.text), marks);
      const endingNotes = marks.filter((mark) => mark.endOffset === segment.end && numbers.has(mark.id));
      return text + endingNotes.map((mark) => `<sup class="note-ref">${numbers.get(mark.id)}</sup>`).join('');
    })
    .join('');
}

function wrapInMarks(html: string, marks: readonly ExportAnnotation[]): string {
  return marks.reduce(
    (inner, mark) => `<span class="mark ${mark.kind} c-${mark.color}">${inner}</span>`,
    html,
  );
}

function renderNoteList(annotations: readonly ExportAnnotation[], numbers: ReadonlyMap<string, number>) {
  const notes = annotations.filter((annotation) => numbers.has(annotation.id));
  if (notes.length === 0) return '';
  const items = notes.map(
    (annotation) =>
      `<li value="${numbers.get(annotation.id)}">${renderQuote(annotation)}${renderNoteBody(annotation)}</li>`,
  );
  return `<ol class="notes">${items.join('')}</ol>`;
}

function renderQuote(annotation: ExportAnnotation): string {
  return annotation.quote
    ? `<blockquote class="mark-border c-${annotation.color}">${escapeHtml(annotation.quote)}</blockquote>`
    : '';
}

function renderNoteBody(annotation: ExportAnnotation): string {
  const body = annotation.body ? `<p class="note-body">${escapeHtml(annotation.body)}</p>` : '';
  const tags = annotation.tags.length
    ? `<p class="tags">${annotation.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join(' ')}</p>`
    : '';
  return body + tags;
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
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
body { font-family: 'Amiri', 'Noto Naskh Arabic', serif; font-size: 13.5pt; line-height: 1.9; color: #1b1b1b; margin: 0; }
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
.notes, .excerpts { margin: 3mm 0 0; padding-inline-start: 7mm; font-size: 12pt; }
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
