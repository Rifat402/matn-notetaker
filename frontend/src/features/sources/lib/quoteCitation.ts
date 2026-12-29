import { formatInternalLink, type BookDto, type BookSearchHitDto } from '@matn/contracts';

/** Where in a book a quote was found, as students cite it: "ج1 ص12", or the page in the app when the print page is unknown. */
export function quotePlace(hit: Pick<BookSearchHitDto, 'volume' | 'printedPage' | 'pageIndex' | 'part'>): string {
  const page = hit.printedPage === null ? `صفحة ${hit.pageIndex}` : hit.volume ? `ج${hit.volume} ص${hit.printedPage}` : `ص${hit.printedPage}`;
  return hit.part === 'footnotes' ? `${page}، الحاشية` : page;
}

/** The words as they are written in the source, on one line. */
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** «the words found» followed by a link to where they are: the page of a book, or the notebook. */
export function formatQuote(book: Pick<BookDto, 'id' | 'title' | 'source'>, words: string, hit?: Pick<BookSearchHitDto, 'volume' | 'printedPage' | 'pageIndex' | 'part'>): string {
  const link =
    book.source === 'notebook' || !hit
      ? formatInternalLink(book.title, { kind: 'notebook', notebookId: book.id })
      : formatInternalLink(`${book.title}، ${quotePlace(hit)}`, { kind: 'page', bookId: book.id, pageIndex: hit.pageIndex });
  return `«${oneLine(words)}» (${link})`;
}
