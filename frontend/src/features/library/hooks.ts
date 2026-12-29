import type { ShelfEntryDto } from '@matn/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import {
  createFolder,
  deleteFolder,
  fetchFolders,
  fetchShelf,
  importFromShamela,
  createExcerpt,
  importManual,
  addShelfEntry,
  moveShelfEntry,
  removeShelfEntry,
  searchShamelaLibrary,
  updateFolder,
  updateReadingPosition,
} from './api';

/** The student's shelf; `enabled: false` reads only what is cached, without asking the server. */
export function useShelf({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: queryKeys.shelf, queryFn: fetchShelf, enabled });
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
export const useCreateExcerpt = () => useShelfMutation(createExcerpt);

/** Takes one copy off the shelf at once, putting it back if the server refuses. */
export function useRemoveShelfEntry() {
  return useOptimisticShelf(removeShelfEntry, (entries, entryId: string) =>
    entries.filter((entry) => entry.id !== entryId),
  );
}

/** Puts another copy of a book in a folder. */
export function useAddShelfEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addShelfEntry,
    onSettled: () => refreshShelf(queryClient),
  });
}

/** Moves one copy to a folder (or out of folders with null), moving the card at once. */
export function useMoveShelfEntry() {
  return useOptimisticShelf(moveShelfEntry, (entries, { entryId, folderId }: { entryId: string; folderId: string | null }) =>
    entries.map((entry) => (entry.id === entryId ? { ...entry, folderId } : entry)),
  );
}

/** A shelf change shown before the server confirms it, and undone if it refuses. */
function useOptimisticShelf<TInput>(
  mutationFn: (input: TInput) => Promise<unknown>,
  apply: (entries: ShelfEntryDto[], input: TInput) => ShelfEntryDto[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (input: TInput) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.shelf });
      const previous = queryClient.getQueryData<ShelfEntryDto[]>(queryKeys.shelf);
      queryClient.setQueryData<ShelfEntryDto[]>(queryKeys.shelf, (entries) => entries && apply(entries, input));
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(queryKeys.shelf, context?.previous),
    onSettled: () => refreshShelf(queryClient),
  });
}

/** Shelf changes move folder counts too. */
async function refreshShelf(queryClient: ReturnType<typeof useQueryClient>) {
  await queryClient.invalidateQueries({ queryKey: queryKeys.shelf });
  await queryClient.invalidateQueries({ queryKey: queryKeys.folders });
}

export function useFolders() {
  return useQuery({ queryKey: queryKeys.folders, queryFn: fetchFolders });
}

/** Folder changes move books too (deleting one empties it), so the shelf is refreshed as well. */
function useFolderMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders });
      await queryClient.invalidateQueries({ queryKey: queryKeys.shelf });
    },
  });
}

export const useCreateFolder = () => useFolderMutation(createFolder);
export const useUpdateFolder = () => useFolderMutation(updateFolder);
export const useDeleteFolder = () => useFolderMutation(deleteFolder);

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
