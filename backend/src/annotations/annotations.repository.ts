import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { AnnotationKind, AnnotationColor } from '@matn/contracts';
import { and, asc, desc, eq, exists, ilike, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { annotations, annotationTags, authors, bookPages, books } from '../database/schema.js';
import type { CursorPosition } from '../common/cursor.js';
import { toContainsPattern } from '../common/like-pattern.js';
import { annotationColumns, cursorTimeColumn, quoteColumn } from './annotation-queries.js';
import type { AnnotationRecord } from './annotation.mapper.js';
import { AnnotationTagsRepository } from './annotation-tags.repository.js';

export interface NewAnnotation {
  userId: string;
  pageId: string;
  kind: AnnotationKind;
  color: AnnotationColor;
  startOffset: number | null;
  endOffset: number | null;
  body: string | null;
  inkPath: string | null;
  tagIds: readonly string[];
}

export interface AnnotationChanges {
  color?: AnnotationColor;
  body?: string | null;
  tagIds?: readonly string[];
}

export interface AnnotationFilter {
  bookId?: string;
  /** Only with bookId: one page of that book. */
  pageIndex?: number;
  tagId?: string;
  kind?: AnnotationKind;
  q?: string;
}

export interface IndexedAnnotationRecord extends AnnotationRecord {
  quote: string | null;
  bookTitle: string;
  volume: string | null;
  printedPage: number | null;
  cursorTime: string;
}

export interface ExportAnnotationRecord extends IndexedAnnotationRecord {
  authorName: string | null;
  pageBody: string;
}

@Injectable()
export class AnnotationsRepository {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly annotationTags: AnnotationTagsRepository,
  ) {}

  listForPage(userId: string, pageId: string): Promise<AnnotationRecord[]> {
    return this.db
      .select(annotationColumns)
      .from(annotations)
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .where(and(eq(annotations.userId, userId), eq(annotations.pageId, pageId)))
      .orderBy(asc(annotations.createdAt));
  }

  async findOne(userId: string, annotationId: string): Promise<AnnotationRecord | null> {
    const [row] = await this.db
      .select(annotationColumns)
      .from(annotations)
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .where(and(eq(annotations.id, annotationId), eq(annotations.userId, userId)));
    return row ?? null;
  }

  insert({ tagIds, ...annotation }: NewAnnotation): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(annotations).values(annotation).returning({ id: annotations.id });
      await this.annotationTags.replace(tx, row.id, tagIds);
      return row.id;
    });
  }

  /** Whether the user owns the annotation (and it was updated). */
  update(userId: string, annotationId: string, { tagIds, ...columns }: AnnotationChanges) {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(annotations)
        .set({ ...columns, updatedAt: sql`now()` })
        .where(and(eq(annotations.id, annotationId), eq(annotations.userId, userId)))
        .returning({ id: annotations.id });
      if (updated.length === 0) return false;
      if (tagIds) await this.annotationTags.replace(tx, annotationId, tagIds);
      return true;
    });
  }

  /** Whether the user owned the annotation. */
  async delete(userId: string, annotationId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(annotations)
      .where(and(eq(annotations.id, annotationId), eq(annotations.userId, userId)))
      .returning({ id: annotations.id });
    return deleted.length > 0;
  }

  /** Newest first, `limit + 1` rows so the caller can tell whether there is a next page. */
  search(
    userId: string,
    filter: AnnotationFilter,
    limit: number,
    after?: CursorPosition,
  ): Promise<IndexedAnnotationRecord[]> {
    const conditions = [...this.filterConditions(userId, filter)];
    if (after) {
      conditions.push(
        sql`(${annotations.createdAt}, ${annotations.id}) < (${after.createdAt}::timestamptz, ${after.id}::uuid)`,
      );
    }
    return this.db
      .select(this.indexColumns())
      .from(annotations)
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .innerJoin(books, eq(books.id, bookPages.bookId))
      .where(and(...conditions))
      .orderBy(desc(annotations.createdAt), desc(annotations.id))
      .limit(limit + 1);
  }

  /** Every matching annotation in reading order: book, page, then position on the page. */
  listForExport(userId: string, filter: AnnotationFilter): Promise<ExportAnnotationRecord[]> {
    return this.db
      .select({ ...this.indexColumns(), authorName: authors.name, pageBody: bookPages.body })
      .from(annotations)
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .innerJoin(books, eq(books.id, bookPages.bookId))
      .leftJoin(authors, eq(authors.id, books.authorId))
      .where(and(...this.filterConditions(userId, filter)))
      .orderBy(
        asc(books.title),
        asc(bookPages.pageIndex),
        sql`${annotations.startOffset} ASC NULLS LAST`,
        asc(annotations.createdAt),
      );
  }

  /** Ids of the student's highlights, underlines and notes the filter matches (drawings have no passage). */
  async listRangedIds(userId: string, filter: AnnotationFilter): Promise<string[]> {
    const rows = await this.db
      .select({ id: annotations.id })
      .from(annotations)
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .where(and(...this.filterConditions(userId, filter), sql`${annotations.kind} <> 'ink'`));
    return rows.map((row) => row.id);
  }

  private indexColumns() {
    return {
      ...annotationColumns,
      quote: quoteColumn,
      bookTitle: books.title,
      volume: bookPages.volume,
      printedPage: bookPages.printedPage,
      cursorTime: cursorTimeColumn,
    };
  }

  private filterConditions(userId: string, filter: AnnotationFilter): SQL[] {
    const conditions: SQL[] = [eq(annotations.userId, userId)];
    if (filter.bookId) conditions.push(eq(bookPages.bookId, filter.bookId));
    if (filter.pageIndex !== undefined) conditions.push(eq(bookPages.pageIndex, filter.pageIndex));
    if (filter.kind) conditions.push(eq(annotations.kind, filter.kind));
    if (filter.tagId) conditions.push(this.hasTag(filter.tagId));
    if (filter.q) conditions.push(this.matchesText(filter.q));
    return conditions;
  }

  private hasTag(tagId: string): SQL {
    return exists(
      this.db
        .select({ one: sql`1` })
        .from(annotationTags)
        .where(and(eq(annotationTags.annotationId, annotations.id), eq(annotationTags.tagId, tagId))),
    );
  }

  /** Diacritic-insensitive match on the note text or the marked passage. */
  private matchesText(query: string): SQL {
    const pattern = toContainsPattern(query);
    return or(
      ilike(sql`normalize_arabic(${annotations.body})`, pattern),
      ilike(sql`normalize_arabic(${quoteColumn})`, pattern),
    ) as SQL;
  }
}
