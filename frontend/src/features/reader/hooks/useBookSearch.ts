import { foldQuery, TEXT_SEARCH_MIN_LENGTH, type BookSearchHitDto, type BookSearchResultDto } from '@matn/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { queryKeys } from '../../../shared/api/queryKeys';
import { useDebouncedValue } from '../../../shared/lib/useDebouncedValue';
import { searchBook } from '../api';

const TYPING_DEBOUNCE_MS = 300;
/** Pages are added as they are read, so a search is fresh for a short while only. */
const SEARCH_STALE_MS = 30_000;

export interface BookSearch {
  query: string;
  setQuery: (query: string) => void;
  /** The query is long enough to search for. */
  searchable: boolean;
  result: BookSearchResultDto | undefined;
  isSearching: boolean;
  error: unknown;
  /** The match being looked at, as an index into result.hits, or null before one is chosen. */
  activeIndex: number | null;
  activeHit: BookSearchHitDto | null;
  /** Looks at a match: the reader turns to its page. */
  select: (index: number) => void;
  /** The next match after the one being looked at, or the first on or after `fromPage`. */
  next: (fromPage: number) => void;
  previous: (fromPage: number) => void;
}

/**
 * A search of one book, kept while the reader turns pages: what was typed,
 * what was found, and which match is being looked at. `onGoTo` turns to a
 * match's page.
 */
export function useBookSearch(bookId: string, onGoTo: (pageIndex: number) => void): BookSearch {
  const [query, setQueryState] = useState('');
  const [active, setActive] = useState<{ query: string; index: number } | null>(null);
  const wanted = foldQuery(query).length >= TEXT_SEARCH_MIN_LENGTH ? query.trim() : '';
  const settled = useDebouncedValue(wanted, TYPING_DEBOUNCE_MS);
  const search = useQuery({
    queryKey: queryKeys.bookSearch(bookId, settled),
    queryFn: ({ signal }) => searchBook(bookId, settled, signal),
    enabled: settled !== '',
    staleTime: SEARCH_STALE_MS,
    placeholderData: keepPreviousData,
  });
  const result = wanted && search.data ? search.data : undefined;
  const hits = result?.hits ?? [];
  // A choice made for other words does not carry over to these.
  const activeIndex = active && active.query === settled && active.index < hits.length ? active.index : null;

  const select = (index: number) => {
    const hit = hits[index];
    if (!hit) return;
    setActive({ query: settled, index });
    onGoTo(hit.pageIndex);
  };

  const step = (direction: 1 | -1, fromPage: number) => {
    if (hits.length === 0) return;
    if (activeIndex !== null && hits[activeIndex].pageIndex === fromPage) {
      select((activeIndex + direction + hits.length) % hits.length);
      return;
    }
    // Nothing chosen on this page yet: start from where the reader is.
    const index =
      direction === 1
        ? hits.findIndex((hit) => hit.pageIndex >= fromPage)
        : hits.findLastIndex((hit) => hit.pageIndex <= fromPage);
    select(index === -1 ? (direction === 1 ? 0 : hits.length - 1) : index);
  };

  return {
    query,
    setQuery: setQueryState,
    searchable: wanted !== '',
    result,
    isSearching: wanted !== '' && (wanted !== settled || search.isFetching),
    error: wanted ? search.error : null,
    activeIndex,
    activeHit: activeIndex === null ? null : hits[activeIndex],
    select,
    next: (fromPage) => step(1, fromPage),
    previous: (fromPage) => step(-1, fromPage),
  };
}
