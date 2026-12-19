import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { BookDto } from '@matn/contracts';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { authors, bookPages, books } from '../database/schema.js';
import { AuthorsRepository } from './authors.repository.js';
import { bookAuthorJoin, bookColumns, readableBy } from './book-queries.js';

export interface NewShamelaBook {
  shamelaBookId: number;
  title: string;
  authorId: string | null;
  publisher: string | null;
  pageCount: number;
}

/** A Shamela book with fewer stored pages than it has. */
export interface IncompleteShamelaBook {
  id: string;
  shamelaBookId: number;
}

const storedPageCount = sql<number>`(SELECT count(*) FROM ${bookPages} WHERE ${bookPages.bookId} = ${books.id})`;
const isIncompleteShamelaBook = and(eq(books.source, 'shamela'), gt(books.pageCount, storedPageCount));

export interface NewManualBook {
  ownerId: string;
  title: string;
  authorName: string | null;
  pages: string[];
}

@Injectable()
export class BooksRepository {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authors: AuthorsRepository,
  ) {}

  async findReadable(bookId: string, userId: string): Promise<BookDto | null> {
    const [book] = await this.db
      .select(bookColumns)
      .from(books)
      .leftJoin(authors, bookAuthorJoin)
      .where(and(eq(books.id, bookId), readableBy(userId)));
    return book ?? null;
  }

  async findByShamelaId(shamelaBookId: number): Promise<BookDto | null> {
    const [book] = await this.db
      .select(bookColumns)
      .from(books)
      .leftJoin(authors, bookAuthorJoin)
      .where(eq(books.shamelaBookId, shamelaBookId));
    return book ?? null;
  }

  /** Inserts the book, or refreshes its details when another import got there first. */
  async upsertShamelaBook(book: NewShamelaBook): Promise<string> {
    const { shamelaBookId: _shamelaBookId, ...details } = book;
    const [row] = await this.db
      .insert(books)
      .values({ ...book, source: 'shamela' })
      .onConflictDoUpdate({ target: books.shamelaBookId, set: details })
      .returning({ id: books.id });
    return row.id;
  }

  /** Shamela books not yet stored in full; the count is derived, never stored. */
  async findIncompleteShamelaBooks(): Promise<IncompleteShamelaBook[]> {
    const rows = await this.db
      .select({ id: books.id, shamelaBookId: books.shamelaBookId })
      .from(books)
      .where(isIncompleteShamelaBook);
    return rows.flatMap((row) => (row.shamelaBookId === null ? [] : [{ id: row.id, shamelaBookId: row.shamelaBookId }]));
  }

  async isIncomplete(bookId: string): Promise<boolean> {
    const [row] = await this.db.select({ id: books.id }).from(books).where(and(eq(books.id, bookId), isIncompleteShamelaBook));
    return row !== undefined;
  }

  /** Grows the page count when Shamela shows more pages than first recorded. */
  async raisePageCount(bookId: string, pageCount: number): Promise<void> {
    await this.db
      .update(books)
      .set({ pageCount })
      .where(and(eq(books.id, bookId), lt(books.pageCount, pageCount)));
  }

  /** Creates a hand-entered book, its author and all its pages in one transaction. */
  createManualBook(book: NewManualBook): Promise<string> {
    return this.db.transaction(async (tx) => {
      const authorId = book.authorName
        ? await this.authors.upsertNamedAuthor(book.authorName, tx as unknown as Database)
        : null;
      const [row] = await tx
        .insert(books)
        .values({
          source: 'manual',
          ownerId: book.ownerId,
          title: book.title,
          authorId,
          pageCount: book.pages.length,
        })
        .returning({ id: books.id });
      await tx
        .insert(bookPages)
        .values(book.pages.map((body, index) => ({ bookId: row.id, pageIndex: index + 1, body })));
      return row.id;
    });
  }
}
