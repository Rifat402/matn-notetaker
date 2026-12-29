import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { ReviewDeckQuery, ReviewSchedule } from '@matn/contracts';
import { and, asc, count, eq, exists, gt, lte, min, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { annotations, annotationTags, bookPages, books, reviewCards } from '../database/schema.js';

/** A card with what it shows: its annotation, the page text around it and the book. */
export interface ReviewCardRecord extends ReviewSchedule {
  annotationId: string;
  bookId: string;
  bookTitle: string;
  pageIndex: number;
  volume: string | null;
  printedPage: number | null;
  kind: 'highlight' | 'underline' | 'note';
  color: (typeof annotations.color.enumValues)[number];
  startOffset: number;
  endOffset: number;
  pageBody: string;
  note: string | null;
  dueAt: Date;
  lastReviewedAt: Date | null;
}

/** How many ids go into one insert. */
const INSERT_BATCH = 500;

@Injectable()
export class ReviewRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Makes cards of these annotations, due now; returns how many were not cards already. */
  async add(userId: string, annotationIds: readonly string[]): Promise<number> {
    let added = 0;
    for (let at = 0; at < annotationIds.length; at += INSERT_BATCH) {
      const batch = annotationIds.slice(at, at + INSERT_BATCH);
      const rows = await this.db
        .insert(reviewCards)
        .values(batch.map((annotationId) => ({ annotationId, userId })))
        .onConflictDoNothing()
        .returning({ id: reviewCards.annotationId });
      added += rows.length;
    }
    return added;
  }

  /** Whether the student had that card. */
  async remove(userId: string, annotationId: string): Promise<boolean> {
    const removed = await this.db
      .delete(reviewCards)
      .where(and(eq(reviewCards.userId, userId), eq(reviewCards.annotationId, annotationId)))
      .returning({ id: reviewCards.annotationId });
    return removed.length > 0;
  }

  /** Cards due by `now`, soonest due first, then oldest first. */
  due(userId: string, deck: ReviewDeckQuery, now: Date, limit: number): Promise<ReviewCardRecord[]> {
    return this.cards()
      .where(and(...this.deckConditions(userId, deck), lte(reviewCards.dueAt, now)))
      .orderBy(asc(reviewCards.dueAt), asc(reviewCards.createdAt))
      .limit(limit) as Promise<ReviewCardRecord[]>;
  }

  async find(userId: string, annotationId: string): Promise<ReviewCardRecord | null> {
    const [card] = (await this.cards().where(and(eq(reviewCards.userId, userId), eq(reviewCards.annotationId, annotationId)))) as ReviewCardRecord[];
    return card ?? null;
  }

  async saveSchedule(userId: string, annotationId: string, schedule: ReviewSchedule & { dueAt: Date }, reviewedAt: Date): Promise<void> {
    await this.db
      .update(reviewCards)
      .set({ ...schedule, lastReviewedAt: reviewedAt })
      .where(and(eq(reviewCards.userId, userId), eq(reviewCards.annotationId, annotationId)));
  }

  async summary(userId: string, deck: ReviewDeckQuery, now: Date): Promise<{ due: number; total: number; nextDueAt: Date | null }> {
    const conditions = this.deckConditions(userId, deck);
    const [row] = await this.db
      .select({
        total: count(),
        due: sql<number>`count(*) FILTER (WHERE ${reviewCards.dueAt} <= ${now})::int`,
      })
      .from(reviewCards)
      .innerJoin(annotations, eq(annotations.id, reviewCards.annotationId))
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .where(and(...conditions));
    const [next] = await this.db
      .select({ at: min(reviewCards.dueAt) })
      .from(reviewCards)
      .innerJoin(annotations, eq(annotations.id, reviewCards.annotationId))
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .where(and(...conditions, gt(reviewCards.dueAt, now)));
    return { due: row.due, total: row.total, nextDueAt: next.at };
  }

  /**
   * Cards with what they show. Only highlights, underlines and notes become
   * cards (ReviewService refuses drawings), so offsets and kind are those of a ranged mark.
   */
  private cards() {
    return this.db
      .select({
        annotationId: reviewCards.annotationId,
        bookId: books.id,
        bookTitle: books.title,
        pageIndex: bookPages.pageIndex,
        volume: bookPages.volume,
        printedPage: bookPages.printedPage,
        kind: annotations.kind,
        color: annotations.color,
        startOffset: sql<number>`${annotations.startOffset}`,
        endOffset: sql<number>`${annotations.endOffset}`,
        pageBody: bookPages.body,
        note: annotations.body,
        intervalDays: reviewCards.intervalDays,
        ease: reviewCards.ease,
        reps: reviewCards.reps,
        lapses: reviewCards.lapses,
        dueAt: reviewCards.dueAt,
        lastReviewedAt: reviewCards.lastReviewedAt,
      })
      .from(reviewCards)
      .innerJoin(annotations, eq(annotations.id, reviewCards.annotationId))
      .innerJoin(bookPages, eq(bookPages.id, annotations.pageId))
      .innerJoin(books, eq(books.id, bookPages.bookId));
  }

  private deckConditions(userId: string, deck: ReviewDeckQuery): SQL[] {
    const conditions: SQL[] = [eq(reviewCards.userId, userId)];
    if (deck.bookId) conditions.push(eq(bookPages.bookId, deck.bookId));
    if (deck.tagId) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(annotationTags)
            .where(and(eq(annotationTags.annotationId, annotations.id), eq(annotationTags.tagId, deck.tagId))),
        ),
      );
    }
    return conditions;
  }
}
