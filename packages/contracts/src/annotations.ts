import { z } from 'zod';
import { TAG_ID_LIST_LIMIT, type TagDto } from './tags.js';

export const ANNOTATION_KINDS = ['highlight', 'underline', 'note', 'ink'] as const;
export type AnnotationKind = (typeof ANNOTATION_KINDS)[number];

export const RANGED_ANNOTATION_KINDS = ['highlight', 'underline', 'note'] as const;
export type RangedAnnotationKind = (typeof RANGED_ANNOTATION_KINDS)[number];

/** Ink colours a student would find in a pencil case; the UI maps each to a hex value. */
export const ANNOTATION_COLORS = ['yellow', 'green', 'blue', 'pink', 'red', 'black'] as const;
export type AnnotationColor = (typeof ANNOTATION_COLORS)[number];

/** Ink strokes are stored in a page-relative coordinate space of 0..INK_VIEWBOX on both axes. */
export const INK_VIEWBOX = 1000;
export const INK_PATH_MAX_LENGTH = 20_000;
export const NOTE_BODY_MAX_LENGTH = 10_000;

const INK_PATH_PATTERN = /^M[\d.\sMLQ,-]+$/;

const bodySchema = z.string().trim().max(NOTE_BODY_MAX_LENGTH);
const tagIdsSchema = z.array(z.uuid()).max(TAG_ID_LIST_LIMIT);

export const inkPathSchema = z
  .string()
  .max(INK_PATH_MAX_LENGTH)
  .regex(INK_PATH_PATTERN, 'Must be an SVG path made of M, L and Q commands');

const rangedAnnotationSchema = z
  .object({
    kind: z.enum(RANGED_ANNOTATION_KINDS),
    color: z.enum(ANNOTATION_COLORS),
    startOffset: z.int().min(0),
    endOffset: z.int().min(1),
    body: bodySchema.optional(),
    tagIds: tagIdsSchema.optional(),
  })
  .refine((value) => value.endOffset > value.startOffset, {
    message: 'endOffset must be greater than startOffset',
    path: ['endOffset'],
  });

const inkAnnotationSchema = z.object({
  kind: z.literal('ink'),
  color: z.enum(ANNOTATION_COLORS),
  inkPath: inkPathSchema,
  body: bodySchema.optional(),
  tagIds: tagIdsSchema.optional(),
});

export const createAnnotationSchema = z.union([rangedAnnotationSchema, inkAnnotationSchema]);
export type CreateAnnotationInput = z.infer<typeof createAnnotationSchema>;

export const updateAnnotationSchema = z
  .object({
    color: z.enum(ANNOTATION_COLORS),
    body: bodySchema.nullable(),
    tagIds: tagIdsSchema,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');
export type UpdateAnnotationInput = z.infer<typeof updateAnnotationSchema>;

export const ANNOTATION_INDEX_PAGE_SIZE = 30;

export const annotationIndexQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  bookId: z.uuid().optional(),
  tagId: z.uuid().optional(),
  kind: z.enum(ANNOTATION_KINDS).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(ANNOTATION_INDEX_PAGE_SIZE),
});
export type AnnotationIndexQuery = z.infer<typeof annotationIndexQuerySchema>;

export interface AnnotationDto {
  id: string;
  bookId: string;
  pageIndex: number;
  kind: AnnotationKind;
  color: AnnotationColor;
  startOffset: number | null;
  endOffset: number | null;
  body: string | null;
  inkPath: string | null;
  tags: TagDto[];
  /** Whether the student keeps this as a revision card. */
  inReview: boolean;
  createdAt: string;
  updatedAt: string;
}

/** An annotation as listed in the notes index: with the passage it marks and where it sits. */
export interface AnnotationIndexItemDto extends AnnotationDto {
  quote: string | null;
  bookTitle: string;
  volume: string | null;
  printedPage: number | null;
}

export function isRangedKind(kind: AnnotationKind): kind is RangedAnnotationKind {
  return (RANGED_ANNOTATION_KINDS as readonly string[]).includes(kind);
}

/** How each colour is drawn: `ink` for strokes and underlines, `wash` for highlighter fills. */
export const ANNOTATION_PALETTE: Record<AnnotationColor, { ink: string; wash: string }> = {
  yellow: { ink: '#b8860b', wash: 'rgba(255, 221, 87, 0.55)' },
  green: { ink: '#2e7d32', wash: 'rgba(129, 199, 132, 0.5)' },
  blue: { ink: '#1f5fa8', wash: 'rgba(129, 177, 230, 0.5)' },
  pink: { ink: '#ad1457', wash: 'rgba(244, 143, 177, 0.5)' },
  red: { ink: '#b71c1c', wash: 'rgba(239, 120, 120, 0.45)' },
  black: { ink: '#212121', wash: 'rgba(120, 120, 120, 0.35)' },
};
