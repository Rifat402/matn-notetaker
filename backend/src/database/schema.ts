import { ANNOTATION_COLORS, ANNOTATION_KINDS, BOOK_SOURCES } from '@matn/contracts';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const bookSource = pgEnum('book_source', BOOK_SOURCES);
export const annotationKind = pgEnum('annotation_kind', ANNOTATION_KINDS);
export const annotationColor = pgEnum('annotation_color', ANNOTATION_COLORS);

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull(),
  createdAt: createdAt(),
});

export const authors = pgTable(
  'authors',
  {
    id: uuid().primaryKey().defaultRandom(),
    shamelaAuthorId: integer('shamela_author_id').unique(),
    name: text().notNull(),
  },
  (t) => [
    // Authors typed in by hand are deduplicated by name; Shamela authors by their Shamela id.
    uniqueIndex('authors_manual_name_key').on(t.name).where(sql`${t.shamelaAuthorId} IS NULL`),
  ],
);

export const books = pgTable(
  'books',
  {
    id: uuid().primaryKey().defaultRandom(),
    source: bookSource().notNull(),
    shamelaBookId: integer('shamela_book_id').unique(),
    /** Only books typed or pasted in by hand have an owner; Shamela books are shared by everyone. */
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    authorId: uuid('author_id').references(() => authors.id, { onDelete: 'set null' }),
    publisher: text(),
    pageCount: integer('page_count').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check('books_page_count_positive', sql`${t.pageCount} > 0`),
    check(
      'books_source_identity',
      sql`(${t.source} = 'shamela' AND ${t.shamelaBookId} IS NOT NULL AND ${t.ownerId} IS NULL)
       OR (${t.source} = 'manual' AND ${t.shamelaBookId} IS NULL AND ${t.ownerId} IS NOT NULL)`,
    ),
    index('books_owner_id_idx').on(t.ownerId),
  ],
);

export const bookPages = pgTable(
  'book_pages',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    pageIndex: integer('page_index').notNull(),
    volume: text(),
    printedPage: integer('printed_page'),
    body: text().notNull(),
    footnotes: text(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('book_pages_book_page_key').on(t.bookId, t.pageIndex),
    check('book_pages_page_index_positive', sql`${t.pageIndex} > 0`),
  ],
);

export const tocEntries = pgTable(
  'toc_entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => tocEntries.id, {
      onDelete: 'cascade',
    }),
    title: text().notNull(),
    pageIndex: integer('page_index').notNull(),
  },
  (t) => [
    unique('toc_entries_book_page_title_key').on(t.bookId, t.pageIndex, t.title),
    index('toc_entries_parent_id_idx').on(t.parentId),
  ],
);

export const shelfEntries = pgTable(
  'shelf_entries',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    lastPageIndex: integer('last_page_index').notNull().default(1),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.bookId] }),
    index('shelf_entries_book_id_idx').on(t.bookId),
  ],
);

export const annotations = pgTable(
  'annotations',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => bookPages.id, { onDelete: 'cascade' }),
    kind: annotationKind().notNull(),
    color: annotationColor().notNull(),
    startOffset: integer('start_offset'),
    endOffset: integer('end_offset'),
    body: text(),
    inkPath: text('ink_path'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'annotations_shape',
      sql`(${t.kind} = 'ink' AND ${t.inkPath} IS NOT NULL AND ${t.startOffset} IS NULL AND ${t.endOffset} IS NULL)
       OR (${t.kind} <> 'ink' AND ${t.inkPath} IS NULL AND ${t.startOffset} >= 0 AND ${t.endOffset} > ${t.startOffset})`,
    ),
    index('annotations_user_page_idx').on(t.userId, t.pageId),
    index('annotations_page_id_idx').on(t.pageId),
    index('annotations_user_created_idx').on(t.userId, t.createdAt.desc(), t.id.desc()),
  ],
);

export const tags = pgTable(
  'tags',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('tags_user_name_key').on(t.userId, sql`lower(${t.name})`)],
);

export const annotationTags = pgTable(
  'annotation_tags',
  {
    annotationId: uuid('annotation_id')
      .notNull()
      .references(() => annotations.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.annotationId, t.tagId] }),
    index('annotation_tags_tag_id_idx').on(t.tagId),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type BookPageRow = typeof bookPages.$inferSelect;
export type TocEntryRow = typeof tocEntries.$inferSelect;
export type AnnotationRow = typeof annotations.$inferSelect;
export type TagRow = typeof tags.$inferSelect;
