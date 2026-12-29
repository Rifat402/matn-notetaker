import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { BackupBook, BackupCounts, BackupFile } from '@matn/contracts';
import { randomUUID } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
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

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

const CHUNK = 500;
const ROOT = 'root';
const emptyCounts = (): BackupCounts => ({ folders: 0, books: 0, notebooks: 0, marks: 0, tags: 0, cards: 0 });

/** Inserts many rows in statements of a sensible size. */
async function insertChunked<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let at = 0; at < rows.length; at += CHUNK) await insert(rows.slice(at, at + CHUNK));
}

export interface RestoreOutcome {
  added: BackupCounts;
  skippedMarks: number;
}

/**
 * Puts a backup's contents into a student's account in one transaction,
 * adding only what is missing: folders are matched by their path, tags by
 * name, and books, marks and cards by id, so restoring a file twice adds
 * nothing the second time. Nothing already in the account is changed.
 */
@Injectable()
export class BackupRestoreRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** `shamelaBooks`: the id each Shamela book in the file has on this server, fetched from Shamela beforehand. */
  restore(userId: string, file: BackupFile, shamelaBooks: ReadonlyMap<string, string>): Promise<RestoreOutcome> {
    return this.db.transaction(async (tx) => {
      const added = emptyCounts();
      const tagIds = await this.restoreTags(tx, userId, file, added);
      const folderIds = await this.restoreFolders(tx, userId, file, added);
      const knownBooks = await this.booksTheStudentHas(tx, userId);
      for (const id of new Set(shamelaBooks.values())) if (!knownBooks.has(id)) added.books += 1;
      // Shamela books first: a book of the student's own may have been made from one.
      const bookIds = new Map(shamelaBooks);
      await this.restoreOwnBooks(tx, userId, file, bookIds, added);
      await this.restoreShelf(tx, userId, file, bookIds, folderIds);
      const { annotationIds, skippedMarks } = await this.restoreAnnotations(tx, userId, file, bookIds, tagIds, added);
      await this.restoreCards(tx, userId, file, annotationIds, added);
      return { added, skippedMarks };
    });
  }

  /** How much of the file the account holds already, for the preview before restoring. Reads only. */
  async countExisting(userId: string, file: BackupFile): Promise<BackupCounts> {
    const counts = emptyCounts();
    const tagRows = await this.db.select({ name: tags.name }).from(tags).where(eq(tags.userId, userId));
    const tagNames = new Set(tagRows.map((tag) => tag.name.toLowerCase()));
    counts.tags = file.tags.filter((tag) => tagNames.has(tag.name.toLowerCase())).length;

    const folderRows = await this.db.select({ id: folders.id, parentId: folders.parentId, name: folders.name }).from(folders).where(eq(folders.userId, userId));
    const byPlace = new Map(folderRows.map((folder) => [`${folder.parentId ?? ROOT}|${folder.name.toLowerCase()}`, folder.id]));
    const matched = new Map<string, string>();
    for (const folder of parentsFirst(file.folders)) {
      const parent = folder.parentId ? matched.get(folder.parentId) : ROOT;
      const id = parent ? byPlace.get(`${parent}|${folder.name.toLowerCase()}`) : undefined;
      if (id) matched.set(folder.id, id);
    }
    counts.folders = matched.size;

    const known = await this.booksTheStudentHas(this.db, userId);
    const own = file.books.filter((book) => book.source !== 'shamela');
    const ownRows = own.length
      ? await this.db
          .select({ id: books.id, ownerId: books.ownerId })
          .from(books)
          .where(inArray(books.id, own.map((book) => book.id)))
      : [];
    const mine = new Set(ownRows.filter((row) => row.ownerId === userId).map((row) => row.id));
    counts.books = own.filter((book) => book.source === 'manual' && mine.has(book.id)).length;
    counts.notebooks = own.filter((book) => book.source === 'notebook' && mine.has(book.id)).length;
    const shamelaIds = file.books.flatMap((book) => (book.source === 'shamela' && book.shamelaBookId !== null ? [book.shamelaBookId] : []));
    if (shamelaIds.length) {
      const here = await this.db.select({ id: books.id }).from(books).where(inArray(books.shamelaBookId, shamelaIds));
      counts.books += here.filter((row) => known.has(row.id)).length;
    }

    const annotationIdsInFile = file.annotations.map((annotation) => annotation.id);
    if (annotationIdsInFile.length) {
      const rows = await this.db.select({ id: annotations.id, userId: annotations.userId }).from(annotations).where(inArray(annotations.id, annotationIdsInFile));
      counts.marks = rows.filter((row) => row.userId === userId).length;
    }
    const cardIds = file.reviewCards.map((card) => card.annotationId);
    if (cardIds.length) {
      const rows = await this.db.select({ id: reviewCards.annotationId, userId: reviewCards.userId }).from(reviewCards).where(inArray(reviewCards.annotationId, cardIds));
      counts.cards = rows.filter((row) => row.userId === userId).length;
    }
    return counts;
  }

  private async restoreTags(tx: Tx, userId: string, file: BackupFile, added: BackupCounts): Promise<Map<string, string>> {
    const existing = await tx.select({ id: tags.id, name: tags.name }).from(tags).where(eq(tags.userId, userId));
    const byName = new Map(existing.map((tag) => [tag.name.toLowerCase(), tag.id]));
    const ids = new Map<string, string>();
    for (const tag of file.tags) {
      let id = byName.get(tag.name.toLowerCase());
      if (!id) {
        [{ id }] = await tx.insert(tags).values({ userId, name: tag.name }).returning({ id: tags.id });
        byName.set(tag.name.toLowerCase(), id);
        added.tags += 1;
      }
      ids.set(tag.id, id);
    }
    return ids;
  }

  /** Folders by path: a folder with the same name in the same place is the same folder. */
  private async restoreFolders(tx: Tx, userId: string, file: BackupFile, added: BackupCounts): Promise<Map<string, string>> {
    const existing = await tx.select({ id: folders.id, parentId: folders.parentId, name: folders.name }).from(folders).where(eq(folders.userId, userId));
    const byPlace = new Map(existing.map((folder) => [`${folder.parentId ?? ROOT}|${folder.name.toLowerCase()}`, folder.id]));
    const ids = new Map<string, string>();
    for (const folder of parentsFirst(file.folders)) {
      // A folder whose parent is not in the file goes to the top of the shelf.
      const parentId = folder.parentId ? (ids.get(folder.parentId) ?? null) : null;
      const place = `${parentId ?? ROOT}|${folder.name.toLowerCase()}`;
      let id = byPlace.get(place);
      if (!id) {
        [{ id }] = await tx.insert(folders).values({ userId, parentId, name: folder.name }).returning({ id: folders.id });
        byPlace.set(place, id);
        added.folders += 1;
      }
      ids.set(folder.id, id);
    }
    return ids;
  }

  private async booksTheStudentHas(tx: Database | Tx, userId: string): Promise<Set<string>> {
    const [shelved, marked] = await Promise.all([
      tx.selectDistinct({ id: shelfEntries.bookId }).from(shelfEntries).where(eq(shelfEntries.userId, userId)),
      tx
        .selectDistinct({ id: bookPages.bookId })
        .from(annotations)
        .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
        .where(eq(annotations.userId, userId)),
    ]);
    return new Set([...shelved, ...marked].map((row) => row.id));
  }

  /**
   * The student's own books and notebooks. One still in the account (same id,
   * same owner) is left as it is; one that is gone comes back with its id, or
   * a new one if that id is someone else's.
   */
  private async restoreOwnBooks(tx: Tx, userId: string, file: BackupFile, ids: Map<string, string>, added: BackupCounts): Promise<void> {
    const own = file.books.filter((book) => book.source !== 'shamela');
    if (own.length === 0) return;
    const taken = await tx
      .select({ id: books.id, ownerId: books.ownerId })
      .from(books)
      .where(
        inArray(
          books.id,
          own.map((book) => book.id),
        ),
      );
    const ownerOf = new Map(taken.map((row) => [row.id, row.ownerId]));
    for (const book of sourcesFirst(own)) {
      const owner = ownerOf.get(book.id);
      if (owner === userId) {
        ids.set(book.id, book.id);
        continue;
      }
      const id = owner === undefined ? book.id : randomUUID();
      await this.insertOwnBook(tx, userId, id, book, ids);
      ids.set(book.id, id);
      if (book.source === 'notebook') added.notebooks += 1;
      else added.books += 1;
    }
  }

  private async insertOwnBook(tx: Tx, userId: string, id: string, book: BackupBook, ids: ReadonlyMap<string, string>): Promise<void> {
    const authorId = book.authorName ? await this.namedAuthor(tx, book.authorName) : null;
    const notebook = book.source === 'notebook';
    // A book made from another keeps that link only when the other came back too.
    const sourceBookId = !notebook && book.sourceBookId ? (ids.get(book.sourceBookId) ?? null) : null;
    await tx.insert(books).values({
      id,
      source: notebook ? 'notebook' : 'manual',
      ownerId: userId,
      title: book.title,
      authorId,
      publisher: book.publisher,
      pageCount: notebook ? 1 : Math.max(book.pageCount, ...book.pages.map((page) => page.pageIndex)),
      sourceBookId,
      sourceFirstPage: notebook ? null : book.sourceFirstPage,
    });
    if (notebook) {
      await tx.insert(notebooks).values({ bookId: id, body: book.notebookBody ?? '' });
      return;
    }
    await insertChunked(book.pages, (chunk) => tx.insert(bookPages).values(chunk.map((page) => ({ ...page, bookId: id }))));
    const tocIds = new Map<string, string>();
    for (const entry of parentsFirst(book.toc)) {
      const parentId = entry.parentId ? (tocIds.get(entry.parentId) ?? null) : null;
      const [row] = await tx
        .insert(tocEntries)
        .values({ bookId: id, parentId, title: entry.title, pageIndex: entry.pageIndex })
        .onConflictDoNothing()
        .returning({ id: tocEntries.id });
      // A heading the file repeats is kept once; what hung from the repeat hangs from the top.
      if (row) tocIds.set(entry.id, row.id);
    }
  }

  private async namedAuthor(tx: Tx, name: string): Promise<string> {
    const [author] = await tx
      .insert(authors)
      .values({ name })
      .onConflictDoUpdate({ target: authors.name, targetWhere: sql`${authors.shamelaAuthorId} IS NULL`, set: { name } })
      .returning({ id: authors.id });
    return author.id;
  }

  private async restoreShelf(tx: Tx, userId: string, file: BackupFile, bookIds: ReadonlyMap<string, string>, folderIds: ReadonlyMap<string, string>): Promise<void> {
    const places = file.shelf.flatMap((entry) => {
      const bookId = bookIds.get(entry.bookId);
      if (!bookId) return [];
      return [{ userId, bookId, folderId: entry.folderId ? (folderIds.get(entry.folderId) ?? null) : null, addedAt: new Date(entry.addedAt) }];
    });
    await insertChunked(places, (chunk) => tx.insert(shelfEntries).values(chunk).onConflictDoNothing());
    const positions = file.readingPositions.flatMap((position) => {
      const bookId = bookIds.get(position.bookId);
      return bookId ? [{ userId, bookId, lastPageIndex: position.lastPageIndex, readAt: new Date(position.readAt) }] : [];
    });
    // The bookmark in the account wins: it is newer than any backup of it.
    await insertChunked(positions, (chunk) => tx.insert(readingPositions).values(chunk).onConflictDoNothing());
  }

  private async restoreAnnotations(
    tx: Tx,
    userId: string,
    file: BackupFile,
    bookIds: ReadonlyMap<string, string>,
    tagIds: ReadonlyMap<string, string>,
    added: BackupCounts,
  ): Promise<{ annotationIds: Map<string, string>; skippedMarks: number }> {
    const annotationIds = new Map<string, string>();
    if (file.annotations.length === 0) return { annotationIds, skippedMarks: 0 };
    const existing = await tx
      .select({ id: annotations.id, userId: annotations.userId })
      .from(annotations)
      .where(
        inArray(
          annotations.id,
          file.annotations.map((annotation) => annotation.id),
        ),
      );
    const ownerOf = new Map(existing.map((row) => [row.id, row.userId]));
    const pages = await tx
      .select({ id: bookPages.id, bookId: bookPages.bookId, pageIndex: bookPages.pageIndex, length: sql<number>`length(${bookPages.body})` })
      .from(bookPages)
      .where(inArray(bookPages.bookId, [...new Set(bookIds.values())]));
    const pageAt = new Map(pages.map((page) => [`${page.bookId}:${page.pageIndex}`, page]));

    let skippedMarks = 0;
    const rows: (typeof annotations.$inferInsert)[] = [];
    const links: { annotationId: string; tagId: string }[] = [];
    for (const annotation of file.annotations) {
      if (ownerOf.get(annotation.id) === userId) {
        annotationIds.set(annotation.id, annotation.id);
        continue;
      }
      const bookId = bookIds.get(annotation.bookId);
      const page = bookId ? pageAt.get(`${bookId}:${annotation.pageIndex}`) : undefined;
      const fits = annotation.kind === 'ink' ? annotation.inkPath !== null : annotation.endOffset !== null && annotation.endOffset <= (page?.length ?? 0);
      if (!page || !fits) {
        skippedMarks += 1;
        continue;
      }
      const id = ownerOf.has(annotation.id) ? randomUUID() : annotation.id;
      annotationIds.set(annotation.id, id);
      rows.push({
        id,
        userId,
        pageId: page.id,
        kind: annotation.kind,
        color: annotation.color,
        startOffset: annotation.kind === 'ink' ? null : annotation.startOffset,
        endOffset: annotation.kind === 'ink' ? null : annotation.endOffset,
        body: annotation.body,
        inkPath: annotation.kind === 'ink' ? annotation.inkPath : null,
        createdAt: new Date(annotation.createdAt),
        updatedAt: new Date(annotation.updatedAt),
      });
      for (const tagId of new Set(annotation.tagIds)) {
        const mapped = tagIds.get(tagId);
        if (mapped) links.push({ annotationId: id, tagId: mapped });
      }
    }
    await insertChunked(rows, (chunk) => tx.insert(annotations).values(chunk));
    await insertChunked(links, (chunk) => tx.insert(annotationTags).values(chunk).onConflictDoNothing());
    added.marks += rows.length;
    return { annotationIds, skippedMarks };
  }

  private async restoreCards(tx: Tx, userId: string, file: BackupFile, annotationIds: ReadonlyMap<string, string>, added: BackupCounts): Promise<void> {
    const cards = file.reviewCards.flatMap(({ annotationId, dueAt, lastReviewedAt, ...schedule }) => {
      const id = annotationIds.get(annotationId);
      if (!id) return [];
      const ranged = file.annotations.find((annotation) => annotation.id === annotationId)?.kind !== 'ink';
      return ranged ? [{ annotationId: id, userId, ...schedule, dueAt: new Date(dueAt), lastReviewedAt: lastReviewedAt ? new Date(lastReviewedAt) : null }] : [];
    });
    for (let at = 0; at < cards.length; at += CHUNK) {
      const inserted = await tx.insert(reviewCards).values(cards.slice(at, at + CHUNK)).onConflictDoNothing().returning({ id: reviewCards.annotationId });
      added.cards += inserted.length;
    }
  }
}

/** Items in an order where each comes after the item it hangs from (parentId). */
function parentsFirst<T extends { id: string; parentId: string | null }>(items: readonly T[]): T[] {
  const ids = new Set(items.map((item) => item.id));
  const placed = new Set<string>();
  const ordered: T[] = [];
  let pending = [...items];
  while (pending.length > 0) {
    const ready = pending.filter((item) => !item.parentId || !ids.has(item.parentId) || placed.has(item.parentId));
    // A loop of parents in a broken file: let the rest through at the top.
    const batch = ready.length > 0 ? ready : pending;
    for (const item of batch) {
      placed.add(item.id);
      ordered.push(ready.length > 0 ? item : { ...item, parentId: null });
    }
    pending = pending.filter((item) => !placed.has(item.id));
  }
  return ordered;
}

/** Books made from other books' pages come after the books they were made from. */
function sourcesFirst(own: readonly BackupBook[]): BackupBook[] {
  return parentsFirst(own.map((book) => ({ ...book, parentId: book.sourceBookId }))).map(({ parentId: _parentId, ...book }) => book);
}
