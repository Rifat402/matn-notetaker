import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { BookPageDto } from '@matn/contracts';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { bookPages } from '../database/schema.js';

/** A stored page with the row id annotations refer to. */
export interface BookPageRecord extends BookPageDto {
  id: string;
}

export type NewBookPage = Omit<BookPageRecord, 'id'>;

const pageColumns = {
  id: bookPages.id,
  bookId: bookPages.bookId,
  pageIndex: bookPages.pageIndex,
  volume: bookPages.volume,
  printedPage: bookPages.printedPage,
  body: bookPages.body,
  footnotes: bookPages.footnotes,
};

@Injectable()
export class BookPagesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(bookId: string, pageIndex: number): Promise<BookPageRecord | null> {
    const [page] = await this.db
      .select(pageColumns)
      .from(bookPages)
      .where(and(eq(bookPages.bookId, bookId), eq(bookPages.pageIndex, pageIndex)));
    return page ?? null;
  }

  /** Stores a page once; a concurrent fetch of the same page keeps the first copy. */
  insertIfMissing(page: NewBookPage): Promise<void> {
    return this.insertManyIfMissing([page]);
  }

  /** Stores pages in one statement, keeping any already stored. */
  async insertManyIfMissing(pages: NewBookPage[]): Promise<void> {
    if (pages.length === 0) return;
    await this.db.insert(bookPages).values(pages).onConflictDoNothing();
  }
}
