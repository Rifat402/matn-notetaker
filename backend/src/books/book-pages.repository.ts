import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { BookPageDto } from '@matn/contracts';
import { and, asc, count, eq, ilike, or, sql } from 'drizzle-orm';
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

  /**
   * Stored pages whose matn or footnotes may contain the search, in page
   * order: `pattern` is a LIKE pattern over normalize_arabic() of the text,
   * as the trigram indexes on both columns expect. It may match more than the
   * search does; the caller finds the exact matches in the text.
   */
  searchCandidates(bookId: string, pattern: string, limit: number): Promise<BookPageRecord[]> {
    return this.db
      .select(pageColumns)
      .from(bookPages)
      .where(
        and(
          eq(bookPages.bookId, bookId),
          or(ilike(sql`normalize_arabic(${bookPages.body})`, pattern), ilike(sql`normalize_arabic(${bookPages.footnotes})`, pattern)),
        ),
      )
      .orderBy(asc(bookPages.pageIndex))
      .limit(limit);
  }

  async countStored(bookId: string): Promise<number> {
    const [row] = await this.db.select({ stored: count() }).from(bookPages).where(eq(bookPages.bookId, bookId));
    return row.stored;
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
