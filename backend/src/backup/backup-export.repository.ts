import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupBook, type BackupFile } from '@matn/contracts';
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import {
  annotations,
  annotationTags,
  authors,
  bookPages,
  books,
  folders,
  notebooks,
  readingPositions,
  reviewCards,
  shelfEntries,
  tags,
  tocEntries,
} from '../database/schema.js';

const iso = (date: Date) => date.toISOString();

/** Reads everything a student made, for their backup file. */
@Injectable()
export class BackupExportRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async read(userId: string, now: Date): Promise<BackupFile> {
    const [folderRows, shelfRows, positionRows, tagRows, annotationRows, cardRows] = await Promise.all([
      this.db.select({ id: folders.id, parentId: folders.parentId, name: folders.name }).from(folders).where(eq(folders.userId, userId)),
      this.db
        .select({ bookId: shelfEntries.bookId, folderId: shelfEntries.folderId, addedAt: shelfEntries.addedAt })
        .from(shelfEntries)
        .where(eq(shelfEntries.userId, userId)),
      this.db
        .select({ bookId: readingPositions.bookId, lastPageIndex: readingPositions.lastPageIndex, readAt: readingPositions.readAt })
        .from(readingPositions)
        .where(eq(readingPositions.userId, userId)),
      this.db.select({ id: tags.id, name: tags.name }).from(tags).where(eq(tags.userId, userId)),
      this.db
        .select({
          id: annotations.id,
          bookId: bookPages.bookId,
          pageIndex: bookPages.pageIndex,
          kind: annotations.kind,
          color: annotations.color,
          startOffset: annotations.startOffset,
          endOffset: annotations.endOffset,
          body: annotations.body,
          inkPath: annotations.inkPath,
          createdAt: annotations.createdAt,
          updatedAt: annotations.updatedAt,
        })
        .from(annotations)
        .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
        .where(eq(annotations.userId, userId))
        .orderBy(asc(annotations.createdAt)),
      this.db.select().from(reviewCards).where(eq(reviewCards.userId, userId)),
    ]);

    const tagLinks = await this.db
      .select({ annotationId: annotationTags.annotationId, tagId: annotationTags.tagId })
      .from(annotationTags)
      .innerJoin(tags, eq(tags.id, annotationTags.tagId))
      .where(eq(tags.userId, userId));
    const tagsOf = new Map<string, string[]>();
    for (const { annotationId, tagId } of tagLinks) tagsOf.set(annotationId, [...(tagsOf.get(annotationId) ?? []), tagId]);

    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: iso(now),
      folders: folderRows,
      books: await this.readBooks(userId, [
        ...shelfRows.map((row) => row.bookId),
        ...positionRows.map((row) => row.bookId),
        ...annotationRows.map((row) => row.bookId),
      ]),
      shelf: shelfRows.map((row) => ({ ...row, addedAt: iso(row.addedAt) })),
      readingPositions: positionRows.map((row) => ({ ...row, readAt: iso(row.readAt) })),
      tags: tagRows,
      annotations: annotationRows.map((row) => ({
        ...row,
        tagIds: tagsOf.get(row.id) ?? [],
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      })),
      reviewCards: cardRows.map((card) => ({
        annotationId: card.annotationId,
        dueAt: iso(card.dueAt),
        intervalDays: card.intervalDays,
        ease: card.ease,
        reps: card.reps,
        lapses: card.lapses,
        lastReviewedAt: card.lastReviewedAt ? iso(card.lastReviewedAt) : null,
      })),
    };
  }

  /**
   * The books the student uses, and every book of their own: with all its
   * pages, contents and (for a notebook) text. Shamela books are references.
   * A book made from another's pages brings that book too, so it can be linked again.
   */
  private async readBooks(userId: string, usedIds: string[]): Promise<BackupBook[]> {
    const ownRows = await this.db.select({ id: books.id, sourceBookId: books.sourceBookId }).from(books).where(eq(books.ownerId, userId));
    const ids = [...new Set([...usedIds, ...ownRows.map((row) => row.id), ...ownRows.flatMap((row) => (row.sourceBookId ? [row.sourceBookId] : []))])];
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({
        id: books.id,
        source: books.source,
        shamelaBookId: books.shamelaBookId,
        ownerId: books.ownerId,
        title: books.title,
        authorName: authors.name,
        publisher: books.publisher,
        pageCount: books.pageCount,
        sourceBookId: books.sourceBookId,
        sourceFirstPage: books.sourceFirstPage,
      })
      .from(books)
      .leftJoin(authors, eq(authors.id, books.authorId))
      // Only books the student may read: their own, and Shamela's.
      .where(and(inArray(books.id, ids), or(isNull(books.ownerId), eq(books.ownerId, userId))))
      .orderBy(asc(books.createdAt));

    const owned = rows.filter((row) => row.ownerId === userId).map((row) => row.id);
    const [pageRows, tocRows, notebookRows] = owned.length
      ? await Promise.all([
          this.db
            .select({
              bookId: bookPages.bookId,
              pageIndex: bookPages.pageIndex,
              volume: bookPages.volume,
              printedPage: bookPages.printedPage,
              body: bookPages.body,
              footnotes: bookPages.footnotes,
            })
            .from(bookPages)
            .where(inArray(bookPages.bookId, owned))
            .orderBy(asc(bookPages.bookId), asc(bookPages.pageIndex)),
          this.db
            .select({ bookId: tocEntries.bookId, id: tocEntries.id, parentId: tocEntries.parentId, title: tocEntries.title, pageIndex: tocEntries.pageIndex })
            .from(tocEntries)
            .where(inArray(tocEntries.bookId, owned)),
          this.db.select({ bookId: notebooks.bookId, body: notebooks.body }).from(notebooks).where(inArray(notebooks.bookId, owned)),
        ])
      : [[], [], []];

    const group = <T extends { bookId: string }>(items: T[]) => {
      const byBook = new Map<string, Omit<T, 'bookId'>[]>();
      for (const { bookId, ...item } of items) byBook.set(bookId, [...(byBook.get(bookId) ?? []), item]);
      return byBook;
    };
    const pagesOf = group(pageRows);
    const tocOf = group(tocRows);
    const notebookOf = new Map(notebookRows.map((row) => [row.bookId, row.body]));

    return rows.map(({ ownerId: _ownerId, ...book }) => ({
      ...book,
      pages: pagesOf.get(book.id) ?? [],
      toc: tocOf.get(book.id) ?? [],
      notebookBody: notebookOf.get(book.id) ?? null,
    }));
  }
}
