import { z } from 'zod';
import { ANNOTATION_COLORS, ANNOTATION_KINDS, inkPathSchema, NOTE_BODY_MAX_LENGTH } from './annotations.js';
import { BOOK_SOURCES } from './books.js';
import { FOLDER_NAME_MAX_LENGTH } from './folders.js';
import { TAG_NAME_MAX_LENGTH } from './tags.js';

/**
 * A student's own work as one JSON file: folders, the books they pasted or
 * made, notebooks, notes and drawings, tags, bookmarks and revision cards.
 * Books from Shamela are kept as references (and fetched again from Shamela
 * on restore); their pages are not part of the student's work.
 */
export const BACKUP_FORMAT = 'matn-notetaker-backup';
export const BACKUP_VERSION = 1;
/** The largest backup the server takes back: it holds every book a student pasted in. */
export const BACKUP_MAX_BYTES = 200 * 1024 * 1024;

const uuid = z.uuid();
const timestamp = z.iso.datetime({ offset: true });

const backupPageSchema = z.object({
  pageIndex: z.int().min(1),
  volume: z.string().nullable(),
  printedPage: z.int().nullable(),
  body: z.string(),
  footnotes: z.string().nullable(),
});

const backupTocEntrySchema = z.object({
  id: uuid,
  parentId: uuid.nullable(),
  title: z.string().min(1),
  pageIndex: z.int().min(1),
});

const backupBookSchema = z.object({
  id: uuid,
  source: z.enum(BOOK_SOURCES),
  shamelaBookId: z.int().positive().nullable(),
  title: z.string().trim().min(1).max(300),
  authorName: z.string().max(300).nullable(),
  publisher: z.string().max(500).nullable(),
  pageCount: z.int().min(1),
  /** For a book made from another's pages: that book, and which of its pages is page 1. */
  sourceBookId: uuid.nullable(),
  sourceFirstPage: z.int().min(1).nullable(),
  /** Every stored page of a book of the student's own; none for Shamela books. */
  pages: z.array(backupPageSchema),
  toc: z.array(backupTocEntrySchema),
  /** A notebook's Markdown, or null for other books. */
  notebookBody: z.string().nullable(),
});

export const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: timestamp,
  folders: z.array(z.object({ id: uuid, parentId: uuid.nullable(), name: z.string().trim().min(1).max(FOLDER_NAME_MAX_LENGTH) })),
  books: z.array(backupBookSchema),
  shelf: z.array(z.object({ bookId: uuid, folderId: uuid.nullable(), addedAt: timestamp })),
  readingPositions: z.array(z.object({ bookId: uuid, lastPageIndex: z.int().min(1), readAt: timestamp })),
  tags: z.array(z.object({ id: uuid, name: z.string().trim().min(1).max(TAG_NAME_MAX_LENGTH) })),
  annotations: z.array(
    z.object({
      id: uuid,
      bookId: uuid,
      pageIndex: z.int().min(1),
      kind: z.enum(ANNOTATION_KINDS),
      color: z.enum(ANNOTATION_COLORS),
      startOffset: z.int().min(0).nullable(),
      endOffset: z.int().min(1).nullable(),
      body: z.string().max(NOTE_BODY_MAX_LENGTH).nullable(),
      inkPath: inkPathSchema.nullable(),
      tagIds: z.array(uuid),
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  ),
  reviewCards: z.array(
    z.object({
      annotationId: uuid,
      dueAt: timestamp,
      intervalDays: z.int().min(0),
      ease: z.number().min(1.3),
      reps: z.int().min(0),
      lapses: z.int().min(0),
      lastReviewedAt: timestamp.nullable(),
    }),
  ),
});
export type BackupFile = z.infer<typeof backupFileSchema>;
export type BackupBook = BackupFile['books'][number];

/** What a backup holds, or what restoring it added, counted the way the student thinks of it. */
export interface BackupCounts {
  folders: number;
  books: number;
  notebooks: number;
  /** Highlights, underlines, notes and drawings. */
  marks: number;
  tags: number;
  cards: number;
}

/** Before restoring: what the file holds, and how much of it the account has already. */
export interface BackupPreviewDto {
  exportedAt: string;
  inFile: BackupCounts;
  alreadyHere: BackupCounts;
}

export interface BackupRestoreResultDto {
  added: BackupCounts;
  /** Marks that could not be put back, because the page they were on could not be fetched. */
  skippedMarks: number;
}
