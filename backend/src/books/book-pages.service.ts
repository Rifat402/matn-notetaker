import { Injectable, NotFoundException } from '@nestjs/common';
import type { BookDto } from '@matn/contracts';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { BookPagesRepository, type BookPageRecord } from './book-pages.repository.js';
import { ShamelaPageStore } from './shamela-page-store.service.js';

@Injectable()
export class BookPagesService {
  constructor(
    private readonly pages: BookPagesRepository,
    private readonly shamela: ShamelaGateway,
    private readonly shamelaPageStore: ShamelaPageStore,
  ) {}

  /** A page of a readable book; Shamela pages are fetched on first read and kept. */
  async getPage(book: BookDto, pageIndex: number): Promise<BookPageRecord> {
    if (pageIndex > book.pageCount) throw new NotFoundException('Page not found');
    const stored = await this.pages.find(book.id, pageIndex);
    if (stored) return stored;
    if (book.shamelaBookId === null) throw new NotFoundException('Page not found');
    return this.fetchFromShamela(book.id, book.shamelaBookId, pageIndex);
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
