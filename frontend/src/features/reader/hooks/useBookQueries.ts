import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { queryKeys } from '../../../shared/api/queryKeys';
import { fetchBook, fetchPage, fetchPageAnnotations, fetchToc } from '../api';

/** Page text never changes once stored, so it is cached for the whole session. */
const PAGE_STALE_TIME = Infinity;

export function useBook(bookId: string) {
  return useQuery({ queryKey: queryKeys.book(bookId), queryFn: () => fetchBook(bookId) });
}

export function useToc(bookId: string) {
  return useQuery({ queryKey: queryKeys.toc(bookId), queryFn: () => fetchToc(bookId) });
}

export function useBookPage(bookId: string, pageIndex: number) {
  return useQuery({
    queryKey: queryKeys.page(bookId, pageIndex),
    queryFn: () => fetchPage(bookId, pageIndex),
    staleTime: PAGE_STALE_TIME,
  });
}

export function usePageAnnotations(bookId: string, pageIndex: number) {
  return useQuery({
    queryKey: queryKeys.pageAnnotations(bookId, pageIndex),
    queryFn: () => fetchPageAnnotations(bookId, pageIndex),
  });
}

/** Loads the next page in the background so turning the page feels instant. */
export function usePrefetchPage(bookId: string, pageIndex: number | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (pageIndex === null) return;
    void queryClient.prefetchQuery({
      queryKey: queryKeys.page(bookId, pageIndex),
      queryFn: () => fetchPage(bookId, pageIndex),
      staleTime: PAGE_STALE_TIME,
    });
  }, [queryClient, bookId, pageIndex]);
}
