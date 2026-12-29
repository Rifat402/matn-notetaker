import { z } from 'zod';
import { parseShamelaReference } from './shamela-reference.js';
import { TEXT_SEARCH_MIN_LENGTH } from './text-search.js';

/**
 * Where a book comes from: Shamela (shared by everyone), typed or pasted by a
 * student (or made from another book's pages), or a student's notebook, a
 * Markdown text that sits on the shelf like any book.
 */
export const BOOK_SOURCES = ['shamela', 'manual', 'notebook'] as const;
export type BookSource = (typeof BOOK_SOURCES)[number];

export const MANUAL_TEXT_MAX_LENGTH = 2_000_000;

/**
 * Where an imported book goes on the importer's shelf: a folder, or null for
 * the top of the shelf. Left out, the book is only made sure to be on the
 * shelf somewhere.
 */
const importDestination = { folderId: z.uuid().nullable().optional() };

export const importShamelaBookSchema = z.object({
  ...importDestination,
  reference: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((value) => parseShamelaReference(value) !== null, {
      message: 'Enter a Shamela book number or a link such as https://shamela.ws/book/9771',
    }),
});
export type ImportShamelaBookInput = z.infer<typeof importShamelaBookSchema>;

export const importManualBookSchema = z.object({
  ...importDestination,
  title: z.string().trim().min(1).max(300),
  authorName: z.string().trim().min(1).max(200).optional(),
  text: z.string().min(1).max(MANUAL_TEXT_MAX_LENGTH),
});
export type ImportManualBookInput = z.infer<typeof importManualBookSchema>;

/**
 * A new book made from a run of another book's pages, both ends included. It
 * keeps that book's author; its own page 1 is the source's `firstPage`.
 */
export const createExcerptSchema = z
  .object({
    ...importDestination,
    sourceBookId: z.uuid(),
    title: z.string().trim().min(1).max(300),
    firstPage: z.int().min(1),
    lastPage: z.int().min(1),
  })
  .refine((input) => input.lastPage >= input.firstPage, {
    message: 'The last page cannot come before the first',
    path: ['lastPage'],
  });
export type CreateExcerptInput = z.infer<typeof createExcerptSchema>;

export const pageIndexSchema = z.coerce.number().int().min(1);

export const updateReadingPositionSchema = z.object({
  lastPageIndex: z.int().min(1),
});
export type UpdateReadingPositionInput = z.infer<typeof updateReadingPositionSchema>;

export interface BookDto {
  id: string;
  title: string;
  authorName: string | null;
  publisher: string | null;
  source: BookSource;
  shamelaBookId: number | null;
  pageCount: number;
}

/**
 * One place a book has on the student's shelf. The same book may have several
 * (one per folder); its notes and reading position are shared by all of them.
 */
export interface ShelfEntryDto {
  id: string;
  book: BookDto;
  /** The student's folder holding this book, or null when it sits loose on the shelf. */
  folderId: string | null;
  lastPageIndex: number;
  /** When the student last turned a page of this book, or null if never opened. */
  lastReadAt: string | null;
  annotationCount: number;
  addedAt: string;
}

export interface TocEntryDto {
  id: string;
  title: string;
  pageIndex: number;
  children: TocEntryDto[];
}

export interface BookPageDto {
  bookId: string;
  pageIndex: number;
  volume: string | null;
  printedPage: number | null;
  body: string;
  footnotes: string | null;
}

/** At most this many matches come back from one search of a book. */
export const BOOK_SEARCH_MAX_HITS = 500;

export const bookSearchQuerySchema = z.object({
  q: z.string().trim().min(TEXT_SEARCH_MIN_LENGTH, 'Type at least two letters').max(200),
});
export type BookSearchQuery = z.infer<typeof bookSearchQuerySchema>;

/** One place a search found in a book, with the words around it. */
export interface BookSearchHitDto {
  pageIndex: number;
  volume: string | null;
  printedPage: number | null;
  /** Whether it is in the matn or in the page's footnotes (hamesh). */
  part: 'body' | 'footnotes';
  /** Which match this is among those in the same part of the same page, from 0. */
  ordinal: number;
  before: string;
  match: string;
  after: string;
}

export interface BookSearchResultDto {
  hits: BookSearchHitDto[];
  /** True when there were more matches than came back. */
  truncated: boolean;
  /**
   * How many of the book's pages are stored and so were searched. Books read
   * from shamela.ws store their pages as they are opened, so a search there
   * covers only the pages read so far.
   */
  storedPages: number;
  pageCount: number;
}
