import { formatInternalLink, internalHref, parseInternalHref } from './internal-links.js';

const ID = '11111111-1111-4111-8111-111111111111';

describe('internal links', () => {
  it('round-trips pages, books and notebooks through their paths', () => {
    for (const link of [
      { kind: 'page', bookId: ID, pageIndex: 112 },
      { kind: 'book', bookId: ID },
      { kind: 'notebook', notebookId: ID },
    ] as const) {
      expect(parseInternalHref(internalHref(link))).toEqual(link);
    }
  });

  it('refuses paths that are not the library’s own', () => {
    expect(parseInternalHref('https://example.com')).toBeNull();
    expect(parseInternalHref(`/books/${ID}/pages/0`)).toBeNull();
    expect(parseInternalHref('/books/not-an-id')).toBeNull();
  });

  it('writes a Markdown link whose label cannot close it early', () => {
    expect(formatInternalLink('الشرح [الممتع]', { kind: 'book', bookId: ID })).toBe(`[الشرح (الممتع)](/books/${ID})`);
  });
});
