import type { AddReviewCardsInput, ReviewDeckQuery, ReviewGrade } from '@matn/contracts';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import { addReviewCards, answerReviewCard, fetchDueCards, fetchReviewSummary, removeReviewCard } from './api';

/** Cards come due as time passes, so the count is looked at again every few minutes. */
const SUMMARY_REFRESH_MS = 5 * 60_000;

export function useReviewSummary(deck: ReviewDeckQuery = {}) {
  return useQuery({
    queryKey: queryKeys.reviewSummary(deck),
    queryFn: () => fetchReviewSummary(deck),
    refetchInterval: SUMMARY_REFRESH_MS,
  });
}

/**
 * The cards due for one sitting, read once when it starts: answering a card
 * changes when it is due, but the sitting keeps its own list.
 */
export function useDueCards(deck: ReviewDeckQuery, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reviewDue(deck),
    queryFn: () => fetchDueCards(deck),
    enabled,
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** Cards changed: counts and the marks' "revising" state both need a fresh look. */
function refreshAfterCardChange(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['review', 'summary'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.annotations });
}

export function useAddReviewCards() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: AddReviewCardsInput) => addReviewCards(input), onSuccess: () => refreshAfterCardChange(queryClient) });
}

export function useRemoveReviewCard() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: removeReviewCard, onSuccess: () => refreshAfterCardChange(queryClient) });
}

export function useAnswerReviewCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ annotationId, grade }: { annotationId: string; grade: ReviewGrade }) => answerReviewCard(annotationId, grade),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['review', 'summary'] }),
  });
}
