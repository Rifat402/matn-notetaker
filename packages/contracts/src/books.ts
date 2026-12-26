import { z } from 'zod';
import { parseShamelaReference } from './shamela-reference.js';

export const BOOK_SOURCES = ['shamela', 'manual'] as const;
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
