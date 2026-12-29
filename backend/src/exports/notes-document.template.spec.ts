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

  it('numbers notes and puts each in the margin where its passage starts', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ kind: 'note', body: 'فائدة', startOffset: 4, endOffset: 10, tags: ['نحو'] })]),
    );
    // Anchored just after the passage's first word, which is the whole passage here.
    expect(html).toContain('<div class="matn with-margin">باب <span class="mark note c-yellow">الكلام</span><span class="side-notes left"><span class="side-note');
    expect(html).toContain('<span class="side-num">1</span> <span class="side-body" dir="auto">فائدة</span>');
    expect(html).toContain('<sup class="note-ref">1</sup>');
    expect(html).toContain('<span class="tag">نحو</span>');
    expect(html).not.toContain('<ol class="notes">');
  });

  it('keeps pages without notes at full width', () => {
    const html = renderNotesDocument(documentWith([annotation({})]));
    expect(html).toContain('<div class="matn">');
  });

  it('anchors a note after the first word of a passage running over several words', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ kind: 'note', body: 'x', startOffset: 0, endOffset: 10 })]),
    );
    expect(html).toContain(
      '<span class="mark note c-yellow">باب</span><span class="side-notes left">',
    );
    expect(html).toContain('</span></span><span class="mark note c-yellow"> الكلام</span><sup class="note-ref">1</sup>');
  });

  it('keeps a note out of a word that an overlapping mark splits', () => {
    // The highlight ends inside "الكلام", so the note's first segment ends mid-word.
    const html = renderNotesDocument(
      documentWith([
        annotation({ id: 'n', kind: 'note', body: 'x', startOffset: 4, endOffset: 10 }),
        annotation({ id: 'h', kind: 'highlight', startOffset: 0, endOffset: 6 }),
      ]),
    );
    expect(html).toContain('باب </span><span class="side-notes left">');
  });

  describe('notes that start on the same line', () => {
    const notes = [
      annotation({ id: 'a', kind: 'note', body: 'first', startOffset: 0, endOffset: 3 }),
      annotation({ id: 'b', kind: 'note', body: 'second', startOffset: 4, endOffset: 6 }),
      annotation({ id: 'c', kind: 'note', body: 'third', startOffset: 7, endOffset: 10 }),
    ];
    /** The note texts of each margin block, in order. */
    const blocks = (html: string) =>
      html
        .split('<span class="side-notes ')
        .slice(1)
        .map((chunk) => `${chunk.slice(0, chunk.indexOf('"'))}:${[...chunk.matchAll(/class="side-body" dir="auto">(\w+)</g)].map((match) => match[1]).join('+')}`);

    it('marks the column, where every note starts and each note at margin width in the measuring draft', () => {
      const html = renderNotesDocument(documentWith(notes), { measuring: true });
      expect(html).toContain('<div data-measure="column"></div>');
      expect(html).toContain('<span class="mark note c-yellow">باب</span><span class="anchor" data-measure="anchor:a"></span>');
      expect(html.match(/data-measure="anchor:/g)).toHaveLength(3);
      expect(html.match(/data-measure="note:/g)).toHaveLength(3);
      expect(html).toContain('body{width:178mm}');
      expect(html).not.toContain('class="side-notes');
    });

    it('sends notes to the nearer margin, gathering those on one line and side into one block', () => {
      const box = (top: number, left: number, height = 20) => ({ top, left, width: 0, height });
      const measurements = new Map([
        ['column', { top: 0, left: 0, width: 600, height: 0 }],
        ['anchor:a', box(100, 550)],
        ['anchor:b', box(102, 500)],
        ['anchor:c', box(140, 40)],
        ['note:a', box(0, 0, 10)],
        ['note:b', box(0, 0, 10)],
        ['note:c', box(0, 0, 10)],
      ]);
      const html = renderNotesDocument(documentWith(notes), { measurements });
      expect(blocks(html)).toEqual(['right:first+second', 'left:third']);
      expect(html).not.toContain('data-measure');
    });

    it('gives each note its own block on the left when nothing was measured', () => {
      const html = renderNotesDocument(documentWith(notes));
      expect(blocks(html)).toEqual(['left:first', 'left:second', 'left:third']);
    });
  });

  it('shows only the marked passages in the excerpts layout', () => {
    const html = renderNotesDocument(documentWith([annotation({ quote: 'باب' })], 'excerpts'));
    expect(html).toContain('<blockquote class="mark-border c-yellow">باب</blockquote>');
    expect(html).not.toContain('class="matn"');
  });

  it('prints bold, italic and underlined words in notes, still escaped', () => {
    const html = renderNotesDocument(
      documentWith([annotation({ kind: 'note', body: '**مهم** *جدا* __هنا__ <b>', startOffset: 0, endOffset: 3 })]),
    );
    expect(html).toContain('<strong>مهم</strong> <em>جدا</em> <u>هنا</u> &lt;b&gt;');
  });

  it('prints a note’s links into the library as their words', () => {
    const body = 'انظر [الشرح، صفحة 3](/books/11111111-1111-4111-8111-111111111111/pages/3)';
    const html = renderNotesDocument(documentWith([annotation({ kind: 'note', body, startOffset: 0, endOffset: 3 })]));
    expect(html).toContain('انظر الشرح، صفحة 3');
    expect(html).not.toContain('/books/');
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
