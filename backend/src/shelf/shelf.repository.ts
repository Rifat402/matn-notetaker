import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { ShelfEntryDto } from '@matn/contracts';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { annotations, authors, bookPages, books, shelfEntries } from '../database/schema.js';
import { bookAuthorJoin, bookColumns } from '../books/book-queries.js';

@Injectable()
export class ShelfRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(userId: string): Promise<ShelfEntryDto[]> {
    const annotationCount = sql<number>`(
      SELECT count(*)::int FROM ${annotations}
      JOIN ${bookPages} ON ${bookPages.id} = ${annotations.pageId}
      WHERE ${annotations.userId} = ${userId} AND ${bookPages.bookId} = ${books.id}
    )`;
    const rows = await this.db
      .select({
        book: bookColumns,
        lastPageIndex: shelfEntries.lastPageIndex,
        addedAt: shelfEntries.addedAt,
        annotationCount,
      })
      .from(shelfEntries)
      .innerJoin(books, eq(books.id, shelfEntries.bookId))
      .leftJoin(authors, bookAuthorJoin)
      .where(eq(shelfEntries.userId, userId))
      .orderBy(desc(shelfEntries.addedAt));
    return rows.map((row) => ({ ...row, addedAt: row.addedAt.toISOString() }));
  }

  async add(userId: string, bookId: string): Promise<void> {
    await this.db.insert(shelfEntries).values({ userId, bookId }).onConflictDoNothing();
  }

  /** Whether the book was on the shelf. */
  async remove(userId: string, bookId: string): Promise<boolean> {
    const removed = await this.db
      .delete(shelfEntries)
      .where(and(eq(shelfEntries.userId, userId), eq(shelfEntries.bookId, bookId)))
      .returning({ bookId: shelfEntries.bookId });
    return removed.length > 0;
  }

  /** Whether the book was on the shelf. */
  async updatePosition(userId: string, bookId: string, lastPageIndex: number): Promise<boolean> {
    const updated = await this.db
      .update(shelfEntries)
      .set({ lastPageIndex })
      .where(and(eq(shelfEntries.userId, userId), eq(shelfEntries.bookId, bookId)))
      .returning({ bookId: shelfEntries.bookId });
    return updated.length > 0;
  }
}
