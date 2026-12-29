import { ANNOTATION_COLORS, ANNOTATION_KINDS, BOOK_SOURCES, HADITH_COLLECTIONS } from '@matn/contracts';
import { sql } from 'drizzle-orm';
import {
  check,
  doublePrecision,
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
export const hadithCollection = pgEnum('hadith_collection', HADITH_COLLECTIONS);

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
    /**
     * A book a student made from a run of another book's pages: the book it
     * came from (null once that book is gone) and which of its pages is this
     * book's page 1. Its pages are copied from that book, as they are read.
     */
    sourceBookId: uuid('source_book_id').references((): AnyPgColumn => books.id, { onDelete: 'set null' }),
    sourceFirstPage: integer('source_first_page'),
    createdAt: createdAt(),
  },
  (t) => [
    check('books_page_count_positive', sql`${t.pageCount} > 0`),
    check(
      'books_excerpt_shape',
      sql`${t.sourceFirstPage} IS NULL OR (${t.source} = 'manual' AND ${t.sourceFirstPage} > 0)`,
    ),
    check('books_excerpt_source_has_start', sql`${t.sourceBookId} IS NULL OR ${t.sourceFirstPage} IS NOT NULL`),
    check(
      'books_source_identity',
      // Everything but Shamela books belongs to a student: pasted books and notebooks.
      sql`(${t.source} = 'shamela' AND ${t.shamelaBookId} IS NOT NULL AND ${t.ownerId} IS NULL)
       OR (${t.source} <> 'shamela' AND ${t.shamelaBookId} IS NULL AND ${t.ownerId} IS NOT NULL)`,
    ),
    index('books_owner_id_idx').on(t.ownerId),
    index('books_source_book_id_idx').on(t.sourceBookId),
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

export const folders = pgTable(
  'folders',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The folder this one sits inside, or null at the top level. Deleting a folder deletes its subfolders. */
    parentId: uuid('parent_id').references((): AnyPgColumn => folders.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // Names are unique among siblings; top-level folders count as siblings of each other.
    uniqueIndex('folders_user_parent_name_key').on(
      t.userId,
      sql`coalesce(${t.parentId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      sql`lower(${t.name})`,
    ),
    index('folders_parent_id_idx').on(t.parentId),
  ],
);

/**
 * A book's place on a student's shelf. The same book may sit in several
 * folders, but only once in each (and only once outside every folder).
 */
export const shelfEntries = pgTable(
  'shelf_entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    /** Deleting a folder leaves its books on the shelf, loose. */
    folderId: uuid('folder_id').references(() => folders.id, { onDelete: 'set null' }),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('shelf_entries_user_book_folder_key').on(
      t.userId,
      t.bookId,
      sql`coalesce(${t.folderId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
    ),
    index('shelf_entries_book_id_idx').on(t.bookId),
    index('shelf_entries_folder_id_idx').on(t.folderId),
  ],
);

/**
 * The text of a notebook: a book of source 'notebook', whose title, owner and
 * places on the shelf are the book's, holding Markdown instead of pages.
 */
export const notebooks = pgTable('notebooks', {
  bookId: uuid('book_id')
    .primaryKey()
    .references(() => books.id, { onDelete: 'cascade' }),
  body: text().notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** The page a student last read in a book: one ribbon per book, shared by all its places on the shelf. */
export const readingPositions = pgTable(
  'reading_positions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    lastPageIndex: integer('last_page_index').notNull().default(1),
    /** When the student last turned a page, for "recently read" on the shelf. */
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.bookId] }), check('reading_positions_page_positive', sql`${t.lastPageIndex} > 0`)],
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

/**
 * A highlight, underline or note the student revises as a flashcard, with
 * where it stands in its review schedule (see scheduleReview in contracts).
 */
export const reviewCards = pgTable(
  'review_cards',
  {
    annotationId: uuid('annotation_id')
      .primaryKey()
      .references(() => annotations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull().defaultNow(),
    intervalDays: integer('interval_days').notNull().default(0),
    ease: doublePrecision().notNull().default(2.5),
    reps: integer().notNull().default(0),
    lapses: integer().notNull().default(0),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('review_cards_user_due_idx').on(t.userId, t.dueAt),
    check('review_cards_schedule', sql`${t.intervalDays} >= 0 AND ${t.ease} >= 1.3 AND ${t.reps} >= 0 AND ${t.lapses} >= 0`),
  ],
);

/**
 * Reference texts students cite in their notes, loaded from backend/data/sources
 * when the server starts (see sources-loader.ts). Their text is searched through
 * normalize_arabic() trigram indexes, written by hand in the migration.
 */
export const quranAyat = pgTable(
  'quran_ayat',
  {
    surah: integer().notNull(),
    ayah: integer().notNull(),
    text: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.surah, t.ayah] })],
);

export const hadiths = pgTable(
  'hadiths',
  {
    collection: hadithCollection().notNull(),
    number: integer().notNull(),
    variant: integer().notNull(),
    /** The number as the edition writes it, e.g. "402.2". */
    label: text().notNull(),
    text: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.collection, t.label] }),
    index('hadiths_collection_number_idx').on(t.collection, t.number, t.variant),
  ],
);

/** Which version of each source file is in the tables, so a server reloads only what changed. */
export const sourceDatasets = pgTable('source_datasets', {
  name: text().primaryKey(),
  version: text().notNull(),
  loadedAt: timestamp('loaded_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type BookRow = typeof books.$inferSelect;
export type BookPageRow = typeof bookPages.$inferSelect;
export type TocEntryRow = typeof tocEntries.$inferSelect;
export type AnnotationRow = typeof annotations.$inferSelect;
export type TagRow = typeof tags.$inferSelect;
export type FolderRow = typeof folders.$inferSelect;
