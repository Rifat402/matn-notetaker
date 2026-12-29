import { sql } from 'drizzle-orm';
import { annotations, bookPages, reviewCards } from '../database/schema.js';

/** Columns of an AnnotationDto, minus tags; select from annotations joined to book_pages. */
export const annotationColumns = {
  id: annotations.id,
  bookId: bookPages.bookId,
  pageIndex: bookPages.pageIndex,
  kind: annotations.kind,
  color: annotations.color,
  startOffset: annotations.startOffset,
  endOffset: annotations.endOffset,
  body: annotations.body,
  inkPath: annotations.inkPath,
  inReview: sql<boolean>`EXISTS (SELECT 1 FROM ${reviewCards} WHERE ${reviewCards.annotationId} = ${annotations.id})`,
  createdAt: annotations.createdAt,
  updatedAt: annotations.updatedAt,
};

/** The passage a ranged annotation marks, cut from the page text; null for ink. */
export const quoteColumn = sql<string | null>`CASE WHEN ${annotations.startOffset} IS NULL THEN NULL
  ELSE substring(${bookPages.body} FROM ${annotations.startOffset} + 1 FOR ${annotations.endOffset} - ${annotations.startOffset}) END`;

/** created_at as UTC text with microseconds, for keyset cursors. */
export const cursorTimeColumn = sql<string>`to_char(${annotations.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
