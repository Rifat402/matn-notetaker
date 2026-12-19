import { Injectable } from '@nestjs/common';
import type { ShamelaPage } from '../shamela/shamela-page.js';
import { BookPagesRepository, type NewBookPage } from './book-pages.repository.js';
import { BooksRepository } from './books.repository.js';
import { TocRepository } from './toc.repository.js';

/** Persists what one fetched Shamela page tells us: its text, contents and the book length. */
@Injectable()
export class ShamelaPageStore {
  constructor(
    private readonly pages: BookPagesRepository,
    private readonly toc: TocRepository,
    private readonly books: BooksRepository,
  ) {}

  async save(bookId: string, page: ShamelaPage): Promise<void> {
    await this.pages.insertIfMissing(toNewBookPage(bookId, page));
    await this.toc.mergeTree(bookId, page.toc);
    await this.books.raisePageCount(bookId, page.pageCount);
  }
}

/** The stored form of a page Shamela served. */
export function toNewBookPage(bookId: string, page: ShamelaPage): NewBookPage {
  return {
    bookId,
    pageIndex: page.pageIndex,
    volume: page.volume,
    printedPage: page.printedPage,
    body: page.body,
    footnotes: page.footnotes,
  };
}
