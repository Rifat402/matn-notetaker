import { Injectable, NotFoundException } from '@nestjs/common';
import type { BookDto } from '@matn/contracts';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { BookPagesRepository, type BookPageRecord } from './book-pages.repository.js';
import { BooksRepository } from './books.repository.js';
import { ShamelaPageStore } from './shamela-page-store.service.js';

@Injectable()
export class BookPagesService {
  constructor(
    private readonly pages: BookPagesRepository,
    private readonly shamela: ShamelaGateway,
    private readonly shamelaPageStore: ShamelaPageStore,
    private readonly books: BooksRepository,
  ) {}

  /**
   * A page of a readable book. Shamela pages are fetched on first read and
   * kept; so are the pages of a book made from another book's pages, copied
   * from that book.
   */
  async getPage(book: BookDto, pageIndex: number): Promise<BookPageRecord> {
    if (pageIndex > book.pageCount) throw new NotFoundException('Page not found');
    const stored = await this.pages.find(book.id, pageIndex);
    if (stored) return stored;
    if (book.shamelaBookId !== null) return this.fetchFromShamela(book.id, book.shamelaBookId, pageIndex);
    return this.copyFromSource(book.id, pageIndex);
  }

  private async copyFromSource(bookId: string, pageIndex: number): Promise<BookPageRecord> {
    const excerpt = await this.books.findExcerptSource(bookId);
    const source = excerpt?.sourceBookId ? await this.books.findById(excerpt.sourceBookId) : null;
    if (!excerpt || !source) throw new NotFoundException('Page not found');
    const { id: _id, ...page } = await this.getPage(source, excerpt.firstPage + pageIndex - 1);
    await this.pages.insertIfMissing({ ...page, bookId, pageIndex });
    const stored = await this.pages.find(bookId, pageIndex);
    if (!stored) throw new NotFoundException('Page not found');
    return stored;
  }

  private async fetchFromShamela(
    bookId: string,
    shamelaBookId: number,
    pageIndex: number,
  ): Promise<BookPageRecord> {
    const fetched = await this.shamela.fetchPage(shamelaBookId, pageIndex);
    await this.shamelaPageStore.save(bookId, fetched);
    const stored = await this.pages.find(bookId, pageIndex);
    if (!stored) throw new NotFoundException('Page not found');
    return stored;
  }
}
