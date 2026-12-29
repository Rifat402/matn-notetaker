import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NotebookDto } from '@matn/contracts';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { books, notebooks } from '../database/schema.js';

const notebookColumns = {
  id: books.id,
  title: books.title,
  body: notebooks.body,
  createdAt: books.createdAt,
  updatedAt: notebooks.updatedAt,
};

/** The student's notebook with that id: their own book of source 'notebook'. */
const ownNotebook = (userId: string, notebookId: string) =>
  and(eq(books.id, notebookId), eq(books.ownerId, userId), eq(books.source, 'notebook'));

function toDto(row: { id: string; title: string; body: string; createdAt: Date; updatedAt: Date }): NotebookDto {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

export interface NotebookChanges {
  title?: string;
  body?: string;
}

@Injectable()
export class NotebooksRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async find(userId: string, notebookId: string, db: Database = this.db): Promise<NotebookDto | null> {
    const [row] = await db
      .select(notebookColumns)
      .from(books)
      .innerJoin(notebooks, eq(notebooks.bookId, books.id))
      .where(ownNotebook(userId, notebookId));
    return row ? toDto(row) : null;
  }

  /** The notebook's book (one page long, as a book must have one) and its text, in one transaction. */
  create(userId: string, title: string, body: string): Promise<NotebookDto> {
    return this.db.transaction(async (tx) => {
      const [book] = await tx
        .insert(books)
        .values({ source: 'notebook', ownerId: userId, title, pageCount: 1 })
        .returning({ id: books.id, title: books.title, createdAt: books.createdAt });
      const [text] = await tx
        .insert(notebooks)
        .values({ bookId: book.id, body })
        .returning({ body: notebooks.body, updatedAt: notebooks.updatedAt });
      return toDto({ ...book, ...text });
    });
  }

  /** Null when the notebook is unknown or someone else's. */
  update(userId: string, notebookId: string, changes: NotebookChanges): Promise<NotebookDto | null> {
    return this.db.transaction(async (tx) => {
      const db = tx as unknown as Database;
      if (!(await this.find(userId, notebookId, db))) return null;
      if (changes.title !== undefined) await tx.update(books).set({ title: changes.title }).where(eq(books.id, notebookId));
      await tx
        .update(notebooks)
        .set({ ...(changes.body === undefined ? {} : { body: changes.body }), updatedAt: sql`now()` })
        .where(eq(notebooks.bookId, notebookId));
      return this.find(userId, notebookId, db);
    });
  }

  /** Deleting the book takes its text, its places on the shelf and its bookmark with it. */
  async delete(userId: string, notebookId: string): Promise<boolean> {
    const deleted = await this.db.delete(books).where(ownNotebook(userId, notebookId)).returning({ id: books.id });
    return deleted.length > 0;
  }
}
