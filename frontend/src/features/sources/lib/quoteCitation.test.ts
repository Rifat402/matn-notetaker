import { parseInternalHref } from '@matn/contracts';
import { describe, expect, it } from 'vitest';
import { formatQuote, quotePlace } from './quoteCitation';

const BOOK = '11111111-1111-4111-8111-111111111111';
const NOTEBOOK = '22222222-2222-4222-8222-222222222222';
const hit = { pageIndex: 40, volume: '1', printedPage: 12, part: 'body' as const };

describe('quote citations', () => {
  it('names the printed volume and page when the book has them', () => {
    expect(quotePlace(hit)).toBe('ج1 ص12');
    expect(quotePlace({ ...hit, volume: null })).toBe('ص12');
    expect(quotePlace({ ...hit, printedPage: null })).toBe('صفحة 40');
    expect(quotePlace({ ...hit, part: 'footnotes' })).toBe('ج1 ص12، الحاشية');
  });

  it('writes the words found with a link to their page, or to the notebook', () => {
    const quote = formatQuote({ id: BOOK, title: 'زاد المستقنع', source: 'shamela' }, 'الْمَاءُ\nطَهُورٌ', hit);
    expect(quote).toMatch(/^«الْمَاءُ طَهُورٌ» \(\[زاد المستقنع، ج1 ص12\]\((.+)\)\)$/);
    expect(parseInternalHref(/\]\((.+)\)\)$/.exec(quote)![1])).toEqual({ kind: 'page', bookId: BOOK, pageIndex: 40 });

    const fromNotebook = formatQuote({ id: NOTEBOOK, title: 'فوائد', source: 'notebook' }, 'فائدة');
    expect(parseInternalHref(/\]\((.+)\)\)$/.exec(fromNotebook)![1])).toEqual({ kind: 'notebook', notebookId: NOTEBOOK });
  });
});
