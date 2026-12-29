import { z } from 'zod';
import type { AnnotationColor, AnnotationKind } from './annotations.js';
import type { TagDto } from './tags.js';

/**
 * Revision cards: a highlight, underline or note the student wants to
 * remember. The card shows the passage's surroundings with the passage itself
 * hidden; the student recalls it, reveals it (with their note), and says how
 * well they knew it. That answer sets when the card comes back, spaced
 * further apart each time it is known (SM-2, as in most flashcard apps).
 */
export const REVIEW_GRADES = ['again', 'hard', 'good', 'easy'] as const;
export type ReviewGrade = (typeof REVIEW_GRADES)[number];

/** Where a card stands in its schedule. */
export interface ReviewSchedule {
  /** Days until the card is due again, once known; 0 while it is new or being relearnt. */
  intervalDays: number;
  /** How fast the interval grows; lower for cards often forgotten. */
  ease: number;
  /** Times in a row it was known. */
  reps: number;
  /** Times it was forgotten after being known. */
  lapses: number;
}

export const NEW_CARD_SCHEDULE: ReviewSchedule = { intervalDays: 0, ease: 2.5, reps: 0, lapses: 0 };

const MIN_EASE = 1.3;
const MAX_INTERVAL_DAYS = 3650;
/** A forgotten card comes back in the same sitting. */
export const RELEARN_MINUTES = 10;
const DAY_MS = 86_400_000;

/** The card's schedule after an answer, and when it is next due. */
export function scheduleReview(card: ReviewSchedule, grade: ReviewGrade, now: Date): ReviewSchedule & { dueAt: Date } {
  if (grade === 'again') {
    return {
      intervalDays: 0,
      ease: Math.max(MIN_EASE, card.ease - 0.2),
      reps: 0,
      lapses: card.reps > 0 ? card.lapses + 1 : card.lapses,
      dueAt: new Date(now.getTime() + RELEARN_MINUTES * 60_000),
    };
  }
  const ease = Math.max(MIN_EASE, card.ease + (grade === 'hard' ? -0.15 : grade === 'easy' ? 0.15 : 0));
  const intervalDays = Math.min(MAX_INTERVAL_DAYS, nextInterval(card, grade));
  return { intervalDays, ease: round(ease), reps: card.reps + 1, lapses: card.lapses, dueAt: new Date(now.getTime() + intervalDays * DAY_MS) };
}

function nextInterval({ intervalDays, ease, reps }: ReviewSchedule, grade: Exclude<ReviewGrade, 'again'>): number {
  if (reps === 0) return grade === 'hard' ? 1 : grade === 'good' ? 1 : 4;
  if (reps === 1 && grade !== 'easy') return grade === 'hard' ? 2 : 3;
  const factor = grade === 'hard' ? 1.2 : grade === 'good' ? ease : ease * 1.3;
  // Always at least a day longer than last time, so a known card never stalls.
  return Math.max(intervalDays + 1, Math.round(intervalDays * factor));
}

const round = (value: number) => Math.round(value * 100) / 100;

/** "10 min", "1 day", "3 days", "2 mo", "1.2 yr": how long until a card would come back. */
export function describeInterval(card: ReviewSchedule, grade: ReviewGrade): string {
  if (grade === 'again') return `${RELEARN_MINUTES} min`;
  const days = scheduleReview(card, grade, new Date(0)).intervalDays;
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'}`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${Math.round((days / 365) * 10) / 10} yr`;
}

export const reviewAnswerSchema = z.object({ grade: z.enum(REVIEW_GRADES) });
export type ReviewAnswerInput = z.infer<typeof reviewAnswerSchema>;

/** Which cards to add: one annotation, or every one the notes index filter matches. */
export const addReviewCardsSchema = z.union([
  z.object({ annotationId: z.uuid() }),
  z.object({
    filter: z.object({
      q: z.string().trim().max(200).optional(),
      bookId: z.uuid().optional(),
      tagId: z.uuid().optional(),
      kind: z.enum(['highlight', 'underline', 'note']).optional(),
    }),
  }),
]);
export type AddReviewCardsInput = z.infer<typeof addReviewCardsSchema>;

export interface AddReviewCardsResultDto {
  added: number;
  /** Matching annotations that were cards already. */
  alreadyCards: number;
}

/** A deck: every card, or only those from one book or with one tag. */
export const reviewDeckQuerySchema = z.object({
  bookId: z.uuid().optional(),
  tagId: z.uuid().optional(),
});
export type ReviewDeckQuery = z.infer<typeof reviewDeckQuerySchema>;

export const REVIEW_SESSION_SIZE = 50;

export interface ReviewCardDto extends ReviewSchedule {
  annotationId: string;
  bookId: string;
  bookTitle: string;
  pageIndex: number;
  volume: string | null;
  printedPage: number | null;
  kind: Exclude<AnnotationKind, 'ink'>;
  color: AnnotationColor;
  /** The words before and after the passage on its page, cut at word boundaries. */
  before: string;
  passage: string;
  after: string;
  note: string | null;
  tags: TagDto[];
  dueAt: string;
  lastReviewedAt: string | null;
}

export interface ReviewSummaryDto {
  /** Cards due now. */
  due: number;
  total: number;
  /** When the next card not yet due comes due, if there is one. */
  nextDueAt: string | null;
}
