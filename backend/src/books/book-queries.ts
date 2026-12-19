import { eq, isNull, or, type SQL } from 'drizzle-orm';
import { authors, books } from '../database/schema.js';

/** The columns of a BookDto; select them from books left-joined to authors. */
export const bookColumns = {
  id: books.id,
  title: books.title,
  authorName: authors.name,
  publisher: books.publisher,
  source: books.source,
  shamelaBookId: books.shamelaBookId,
  pageCount: books.pageCount,
};

export const bookAuthorJoin = eq(books.authorId, authors.id);

/** Shamela books are readable by everyone; manual books only by their owner. */
export function readableBy(userId: string): SQL {
  return or(isNull(books.ownerId), eq(books.ownerId, userId)) as SQL;
}
