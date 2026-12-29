import type { ExportAnnotationRecord } from '../annotations/annotations.repository.js';
import { groupForExport } from './export-model.js';

const record = (id: string, bookId: string, pageIndex: number): ExportAnnotationRecord => ({
  id,
  bookId,
  pageIndex,
  bookTitle: `Book ${bookId}`,
  authorName: null,
  volume: null,
  printedPage: null,
  pageBody: `page ${pageIndex}`,
  kind: 'highlight',
  color: 'yellow',
  startOffset: 0,
  endOffset: 1,
  body: null,
  inkPath: null,
  inReview: false,
  quote: 'p',
  createdAt: new Date(),
  updatedAt: new Date(),
  cursorTime: '',
});

describe('groupForExport', () => {
  it('groups consecutive records by book and page', () => {
    const books = groupForExport(
      [record('1', 'a', 1), record('2', 'a', 1), record('3', 'a', 2), record('4', 'b', 5)],
      new Map([['1', [{ id: 't', name: 'fiqh' }]]]),
    );
    expect(books.map((b) => [b.id, b.pages.map((p) => [p.pageIndex, p.annotations.map((a) => a.id)])])).toEqual([
      ['a', [[1, ['1', '2']], [2, ['3']]]],
      ['b', [[5, ['4']]]],
    ]);
    expect(books[0].pages[0].annotations[0].tags).toEqual(['fiqh']);
  });
});
