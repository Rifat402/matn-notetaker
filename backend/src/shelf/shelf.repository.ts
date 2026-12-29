import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { ShelfEntryDto } from '@matn/contracts';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { isUniqueViolation } from '../database/postgres-errors.js';
import { annotations, authors, bookPages, books, readingPositions, shelfEntries } from '../database/schema.js';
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
        id: shelfEntries.id,
        book: bookColumns,
        folderId: shelfEntries.folderId,
        lastPageIndex: sql<number>`coalesce(${readingPositions.lastPageIndex}, 1)`,
        lastReadAt: readingPositions.readAt,
        addedAt: shelfEntries.addedAt,
        annotationCount,
      })
      .from(shelfEntries)
      .innerJoin(books, eq(books.id, shelfEntries.bookId))
      .leftJoin(authors, bookAuthorJoin)
      .leftJoin(
        readingPositions,
        and(eq(readingPositions.userId, shelfEntries.userId), eq(readingPositions.bookId, shelfEntries.bookId)),
      )
      .where(eq(shelfEntries.userId, userId))
      .orderBy(desc(shelfEntries.addedAt), desc(shelfEntries.id));
    return rows.map((row) => ({ ...row, addedAt: row.addedAt.toISOString(), lastReadAt: row.lastReadAt?.toISOString() ?? null }));
  }

  /** Puts the book on the shelf, outside any folder, unless it already has a place there. */
  async ensureOnShelf(userId: string, bookId: string): Promise<void> {
    if (await this.isOnShelf(userId, bookId)) return;
    // Two imports at once both get here; the unique index keeps one loose copy.
    await this.db.insert(shelfEntries).values({ userId, bookId }).onConflictDoNothing();
  }

  /** Puts the book in that folder (or loose); nothing happens when it is already there. */
  async placeEntry(userId: string, bookId: string, folderId: string | null): Promise<void> {
    await this.db.insert(shelfEntries).values({ userId, bookId, folderId }).onConflictDoNothing();
  }

  /** Another place for the book; refused when it already sits in that folder (or loose). */
  async addEntry(userId: string, bookId: string, folderId: string | null): Promise<string> {
    try {
      const [entry] = await this.db
        .insert(shelfEntries)
        .values({ userId, bookId, folderId })
        .returning({ id: shelfEntries.id });
      return entry.id;
    } catch (error) {
      throw mapDuplicatePlace(error);
    }
  }

  /** Whether the user had the entry. Refused when the book already sits in the destination. */
  async moveEntry(userId: string, entryId: string, folderId: string | null): Promise<boolean> {
    try {
      const moved = await this.db
        .update(shelfEntries)
        .set({ folderId })
        .where(and(eq(shelfEntries.id, entryId), eq(shelfEntries.userId, userId)))
        .returning({ id: shelfEntries.id });
      return moved.length > 0;
    } catch (error) {
      throw mapDuplicatePlace(error);
    }
  }

  /** The book whose place it was, or null when the user had no such entry. Other places of the book stay. */
  async removeEntry(userId: string, entryId: string): Promise<string | null> {
    const [removed] = await this.db
      .delete(shelfEntries)
      .where(and(eq(shelfEntries.id, entryId), eq(shelfEntries.userId, userId)))
      .returning({ bookId: shelfEntries.bookId });
    return removed?.bookId ?? null;
  }

  /**
   * Deletes the user's notebook once it has no place left on their shelf: a
   * notebook exists only on the shelf, so with no place it could never be
   * found again. Books stay, ready to be imported again.
   */
  async deleteNotebookIfUnshelved(userId: string, bookId: string): Promise<void> {
    await this.db
      .delete(books)
      .where(
        and(
          eq(books.id, bookId),
          eq(books.ownerId, userId),
          eq(books.source, 'notebook'),
          sql`NOT EXISTS (SELECT 1 FROM ${shelfEntries} WHERE ${shelfEntries.bookId} = ${bookId})`,
        ),
      );
  }

  /** Whether the book was on the shelf. Takes it out of every folder at once. */
  async removeBook(userId: string, bookId: string): Promise<boolean> {
    const removed = await this.db
      .delete(shelfEntries)
      .where(and(eq(shelfEntries.userId, userId), eq(shelfEntries.bookId, bookId)))
      .returning({ id: shelfEntries.id });
    return removed.length > 0;
  }

  async isOnShelf(userId: string, bookId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: shelfEntries.id })
      .from(shelfEntries)
      .where(and(eq(shelfEntries.userId, userId), eq(shelfEntries.bookId, bookId)))
      .limit(1);
    return rows.length > 0;
  }

  async savePosition(userId: string, bookId: string, lastPageIndex: number): Promise<void> {
    await this.db
      .insert(readingPositions)
      .values({ userId, bookId, lastPageIndex })
      .onConflictDoUpdate({ target: [readingPositions.userId, readingPositions.bookId], set: { lastPageIndex, readAt: sql`now()` } });
  }
}

function mapDuplicatePlace(error: unknown): unknown {
  return isUniqueViolation(error)
    ? new ConflictException('This book is already in that folder')
    : error;
}
