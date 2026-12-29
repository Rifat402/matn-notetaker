import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  contextAround,
  REVIEW_SESSION_SIZE,
  scheduleReview,
  type AddReviewCardsInput,
  type AddReviewCardsResultDto,
  type ReviewCardDto,
  type ReviewDeckQuery,
  type ReviewGrade,
  type ReviewSummaryDto,
} from '@matn/contracts';
import { AnnotationTagsRepository } from '../annotations/annotation-tags.repository.js';
import { AnnotationsRepository } from '../annotations/annotations.repository.js';
import { ReviewRepository, type ReviewCardRecord } from './review.repository.js';

/** How much of the page around the passage a card shows, either side. */
const CONTEXT_REACH = 90;

@Injectable()
export class ReviewService {
  constructor(
    private readonly cards: ReviewRepository,
    private readonly annotations: AnnotationsRepository,
    private readonly annotationTags: AnnotationTagsRepository,
  ) {}

  /** One annotation, or every highlight, underline and note a notes-index filter matches. */
  async add(userId: string, input: AddReviewCardsInput): Promise<AddReviewCardsResultDto> {
    const ids = 'annotationId' in input ? await this.ownRangedIds(userId, input.annotationId) : await this.annotations.listRangedIds(userId, input.filter);
    const added = await this.cards.add(userId, ids);
    return { added, alreadyCards: ids.length - added };
  }

  async remove(userId: string, annotationId: string): Promise<void> {
    if (!(await this.cards.remove(userId, annotationId))) throw new NotFoundException('Revision card not found');
  }

  async due(userId: string, deck: ReviewDeckQuery, now = new Date()): Promise<ReviewCardDto[]> {
    return this.toDtos(await this.cards.due(userId, deck, now, REVIEW_SESSION_SIZE));
  }

  async summary(userId: string, deck: ReviewDeckQuery, now = new Date()): Promise<ReviewSummaryDto> {
    const { due, total, nextDueAt } = await this.cards.summary(userId, deck, now);
    return { due, total, nextDueAt: nextDueAt?.toISOString() ?? null };
  }

  /** Records how well the card was known, and when it comes back. */
  async answer(userId: string, annotationId: string, grade: ReviewGrade, now = new Date()): Promise<ReviewCardDto> {
    const card = await this.cards.find(userId, annotationId);
    if (!card) throw new NotFoundException('Revision card not found');
    await this.cards.saveSchedule(userId, annotationId, scheduleReview(card, grade, now), now);
    const [updated] = await this.toDtos([(await this.cards.find(userId, annotationId))!]);
    return updated;
  }

  /** The annotation as a card candidate: refused when it is not the student's, or a drawing. */
  private async ownRangedIds(userId: string, annotationId: string): Promise<string[]> {
    const annotation = await this.annotations.findOne(userId, annotationId);
    if (!annotation) throw new NotFoundException('Annotation not found');
    if (annotation.kind === 'ink') throw new BadRequestException('A drawing has no passage to revise');
    return [annotationId];
  }

  private async toDtos(records: ReviewCardRecord[]): Promise<ReviewCardDto[]> {
    const tags = await this.annotationTags.findByAnnotationIds(records.map((record) => record.annotationId));
    return records.map(({ pageBody, startOffset, endOffset, dueAt, lastReviewedAt, ease, ...card }) => {
      const context = contextAround(pageBody, { start: startOffset, end: endOffset }, CONTEXT_REACH);
      return {
        ...card,
        ease: Math.round(ease * 100) / 100,
        before: context.before,
        passage: pageBody.slice(startOffset, endOffset),
        after: context.after,
        tags: tags.get(card.annotationId) ?? [],
        dueAt: dueAt.toISOString(),
        lastReviewedAt: lastReviewedAt?.toISOString() ?? null,
      };
    });
  }
}
