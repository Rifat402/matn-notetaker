import type {
  AddReviewCardsInput,
  AddReviewCardsResultDto,
  ReviewCardDto,
  ReviewDeckQuery,
  ReviewGrade,
  ReviewSummaryDto,
} from '@matn/contracts';
import { apiRequest } from '../../shared/api/http';

export const fetchReviewSummary = (deck: ReviewDeckQuery) => apiRequest<ReviewSummaryDto>('/review/summary', { query: { ...deck } });

export const fetchDueCards = (deck: ReviewDeckQuery) => apiRequest<ReviewCardDto[]>('/review/due', { query: { ...deck } });

export const addReviewCards = (input: AddReviewCardsInput) =>
  apiRequest<AddReviewCardsResultDto>('/review/cards', { method: 'POST', body: input });

export const removeReviewCard = (annotationId: string) => apiRequest<void>(`/review/cards/${annotationId}`, { method: 'DELETE' });

export const answerReviewCard = (annotationId: string, grade: ReviewGrade) =>
  apiRequest<ReviewCardDto>(`/review/cards/${annotationId}/answer`, { method: 'POST', body: { grade } });
