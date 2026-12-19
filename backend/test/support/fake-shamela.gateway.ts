import type { ShamelaPage, ShamelaTocNode } from '../../src/shamela/shamela-page.js';
import { ShamelaGateway } from '../../src/shamela/shamela.gateway.js';
import { ShamelaNotFoundError, ShamelaUnavailableError } from '../../src/shamela/shamela.errors.js';

export interface FakeBook {
  title: string;
  author: string;
  pages: string[];
  toc?: ShamelaTocNode[];
}

/** An in-memory Shamela: serves configured books and records every request. */
export class FakeShamelaGateway extends ShamelaGateway {
  readonly requests: Array<{ shamelaBookId: number; pageIndex: number }> = [];
  private readonly books = new Map<number, FakeBook>();
  private unavailable = false;

  addBook(shamelaBookId: number, book: FakeBook): void {
    this.books.set(shamelaBookId, book);
  }

  setUnavailable(unavailable: boolean): void {
    this.unavailable = unavailable;
  }

  async fetchPage(shamelaBookId: number, pageIndex: number): Promise<ShamelaPage> {
    this.requests.push({ shamelaBookId, pageIndex });
    if (this.unavailable) throw new ShamelaUnavailableError('shamela.ws refused the request: it blocks automated access');
    const book = this.books.get(shamelaBookId);
    const body = book?.pages[pageIndex - 1];
    if (!book || body === undefined) throw new ShamelaNotFoundError(shamelaBookId, pageIndex);
    return {
      shamelaBookId,
      pageIndex,
      title: book.title,
      author: { name: book.author, shamelaAuthorId: shamelaBookId + 1000 },
      publisher: null,
      pageCount: book.pages.length,
      volume: '1',
      printedPage: pageIndex + 4,
      body,
      footnotes: null,
      toc: book.toc ?? [],
    };
  }
}
