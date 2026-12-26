import { z } from 'zod';
import { pageIndexSchema } from './books.js';

export const EXPORT_LAYOUTS = ['excerpts', 'pages'] as const;
export type ExportLayout = (typeof EXPORT_LAYOUTS)[number];

export const exportQuerySchema = z
  .object({
    bookId: z.uuid().optional(),
    /** Only this page of the book; it is printed even when it carries no marks. */
    pageIndex: pageIndexSchema.optional(),
    tagId: z.uuid().optional(),
    layout: z.enum(EXPORT_LAYOUTS).default('excerpts'),
  })
  .refine((query) => query.pageIndex === undefined || query.bookId !== undefined, {
    message: 'A page can only be exported together with its book',
    path: ['pageIndex'],
  });
export type ExportQuery = z.infer<typeof exportQuerySchema>;
