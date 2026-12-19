import type { ShelfEntryDto } from '@matn/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import {
  fetchShelf,
  importFromShamela,
  importManual,
  removeFromShelf,
  searchShamelaLibrary,
  updateReadingPosition,
} from './api';

export function useShelf() {
  return useQuery({ queryKey: queryKeys.shelf, queryFn: fetchShelf });
}

function useShelfMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.shelf }),
  });
}

export const useImportFromShamela = () => useShelfMutation(importFromShamela);

const LIBRARY_STALE_MS = 60_000;

/**
 * Books downloaded in the server's local Shamela library. Previous results
 * stay on screen while a new search loads, so the list does not flicker.
 */
export function useShamelaLibrary(query: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.shamelaLibrary(query),
    queryFn: ({ signal }) => searchShamelaLibrary(query, signal),
    enabled,
    staleTime: LIBRARY_STALE_MS,
    placeholderData: keepPreviousData,
  });
}
export const useImportManual = () => useShelfMutation(importManual);

export function useRemoveFromShelf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeFromShelf,
    onMutate: async (bookId: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.shelf });
      const previous = queryClient.getQueryData<ShelfEntryDto[]>(queryKeys.shelf);
      queryClient.setQueryData<ShelfEntryDto[]>(queryKeys.shelf, (entries) =>
        entries?.filter((entry) => entry.book.id !== bookId),
      );
      return { previous };
    },
    onError: (_error, _bookId, context) => queryClient.setQueryData(queryKeys.shelf, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.shelf }),
  });
}

/** Remembers the page the student is on, like a ribbon left in the book. */
export function useUpdateReadingPosition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookId, pageIndex }: { bookId: string; pageIndex: number }) =>
      updateReadingPosition(bookId, pageIndex),
    onSuccess: (_result, { bookId, pageIndex }) =>
      queryClient.setQueryData<ShelfEntryDto[]>(queryKeys.shelf, (entries) =>
        entries?.map((entry) => (entry.book.id === bookId ? { ...entry, lastPageIndex: pageIndex } : entry)),
      ),
  });
}
