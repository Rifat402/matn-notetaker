import { z } from 'zod';

export const EXPORT_LAYOUTS = ['excerpts', 'pages'] as const;
export type ExportLayout = (typeof EXPORT_LAYOUTS)[number];

export const exportQuerySchema = z.object({
  bookId: z.uuid().optional(),
  tagId: z.uuid().optional(),
  layout: z.enum(EXPORT_LAYOUTS).default('excerpts'),
});
export type ExportQuery = z.infer<typeof exportQuerySchema>;
