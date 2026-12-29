import { Injectable } from '@nestjs/common';
import type { TocEntryDto } from '@matn/contracts';
import type { TocEntryRow } from '../database/schema.js';
import { BooksRepository } from './books.repository.js';
import { TocRepository } from './toc.repository.js';
import { buildTocTree, excerptTocRows } from './toc-tree.js';

@Injectable()
export class TocService {
  constructor(
    private readonly toc: TocRepository,
    private readonly books: BooksRepository,
  ) {}

  async getTree(bookId: string): Promise<TocEntryDto[]> {
    return buildTocTree(await this.rows(bookId));
  }

  /**
   * A book made from another book's pages has the part of that book's
   * contents that falls in its pages, so it grows as that book's does.
   */
  private async rows(bookId: string): Promise<TocEntryRow[]> {
    const excerpt = await this.books.findExcerptSource(bookId);
    if (!excerpt) return this.toc.listByBook(bookId);
    if (!excerpt.sourceBookId) return [];
    return excerptTocRows(await this.rows(excerpt.sourceBookId), excerpt);
  }
}
