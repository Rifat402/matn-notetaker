import type { ExportAnnotation, ExportDocument } from './export-model.js';
import { renderNotesDocument } from './notes-document.template.js';

const annotation = (overrides: Partial<ExportAnnotation>): ExportAnnotation => ({
  id: 'a1',
  kind: 'highlight',
  color: 'yellow',
  startOffset: 0,
  endOffset: 4,
  quote: 'باب',
  body: null,
  inkPath: null,
  tags: [],
  ...overrides,
});

const documentWith = (
  annotations: ExportAnnotation[],
  layout: ExportDocument['layout'] = 'pages',
): ExportDocument => ({
  ownerName: 'Student',
  generatedAt: new Date('2026-03-01T00:00:00Z'),
  layout,
  filterLabel: null,
  books: [
    {
      id: 'b1',
      title: 'متن الآجرومية',
      authorName: 'ابن آجروم',
      pages: [{ pageIndex: 3, volume: '1', printedPage: 7, body: 'باب الكلام', annotations }],
    },
  ],
});

describe('renderNotesDocument', () => {
  it('renders an RTL Arabic document titled after a single book', () => {
    const html = renderNotesDocument(documentWith([annotation({})]));
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain('<title>فوائد متن الآجرومية</title>');
    expect(html).toContain('ج1 · ص7 · صفحة 3');
  });

  it('marks highlighted passages in the page layout', () => {
    const html = renderNotesDocument(documentWith([annotation({ endOffset: 3 })]));
    expect(html).toContain('<span class="mark highlight c-yellow">باب</span> الكلام');
  });

  it('numbers notes and lists them under the page', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ kind: 'note', body: 'فائدة', endOffset: 3, tags: ['نحو'] })]),
    );
    expect(html).toContain('<sup class="note-ref">1</sup>');
    expect(html).toContain('<li value="1">');
    expect(html).toContain('<p class="note-body">فائدة</p>');
    expect(html).toContain('<span class="tag">نحو</span>');
  });

  it('shows only the marked passages in the excerpts layout', () => {
    const html = renderNotesDocument(documentWith([annotation({ quote: 'باب' })], 'excerpts'));
    expect(html).toContain('<blockquote class="mark-border c-yellow">باب</blockquote>');
    expect(html).not.toContain('class="matn"');
  });

  it('escapes user text', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ body: '<script>alert(1)</script>', kind: 'note' })]),
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('draws ink strokes in a sketch box', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ kind: 'ink', startOffset: null, endOffset: null, quote: null, inkPath: 'M1 1 L5 5', color: 'red' })]),
    );
    expect(html).toContain('<path d="M1 1 L5 5" stroke="#b71c1c" />');
  });

  it('says so when nothing matched', () => {
    const html = renderNotesDocument({ ...documentWith([]), books: [] });
    expect(html).toContain('لا توجد تعليقات مطابقة');
  });
});
