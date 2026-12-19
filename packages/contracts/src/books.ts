import { z } from 'zod';
import { parseShamelaReference } from './shamela-reference.js';

export const BOOK_SOURCES = ['shamela', 'manual'] as const;
export type BookSource = (typeof BOOK_SOURCES)[number];

export const MANUAL_TEXT_MAX_LENGTH = 2_000_000;

export const importShamelaBookSchema = z.object({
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

export interface ShelfEntryDto {
  book: BookDto;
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
