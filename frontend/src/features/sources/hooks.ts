import { SOURCE_SEARCH_MIN_LENGTH, type SourceCollection, type SourceItemDto } from '@matn/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import { useDebouncedValue } from '../../shared/lib/useDebouncedValue';
import { lookupSource, searchSource } from './api';
import type { SourceCommand } from './lib/sourceCommand';

/** Wait for a pause in typing, so "2:255" is one request rather than three. */
const TYPING_DEBOUNCE_MS = 250;
/** The texts never change while the app runs. */
const SOURCES_STALE_MS = Infinity;

export interface SourceResults {
  items: SourceItemDto[];
  isLoading: boolean;
  error: unknown;
}

type SourceRequest = { action: 'lookup' | 'search'; collection: SourceCollection; argument: string };

const NONE: SourceItemDto[] = [];

function requestFor(command: SourceCommand | null): SourceRequest | null {
  if (command?.kind === 'lookup') return { action: 'lookup', collection: command.collection, argument: command.ref };
  if (command?.kind === 'search' && command.text.length >= SOURCE_SEARCH_MIN_LENGTH) {
    return { action: 'search', collection: command.collection, argument: command.text };
  }
  return null;
}

const sameRequest = (a: SourceRequest | null, b: SourceRequest | null) =>
  a?.action === b?.action && a?.collection === b?.collection && a?.argument === b?.argument;

/** The ayat or ahadith a command names or searches for; nothing for other commands. */
export function useSourceResults(command: SourceCommand | null): SourceResults {
  const wanted = requestFor(command);
  const settled = useDebouncedValue(wanted, TYPING_DEBOUNCE_MS);
  const ready = wanted !== null && sameRequest(wanted, settled);
  const query = useQuery({
    queryKey:
      wanted?.action === 'lookup'
        ? queryKeys.sourceLookup(wanted.collection, wanted.argument)
        : queryKeys.sourceSearch(wanted?.collection ?? 'quran', wanted?.argument ?? ''),
    queryFn: ({ signal }) =>
      wanted!.action === 'lookup'
        ? lookupSource(wanted!.collection, wanted!.argument, signal)
        : searchSource(wanted!.collection, wanted!.argument, signal),
    enabled: ready,
    staleTime: SOURCES_STALE_MS,
    // Keep the last list on screen while the next words are typed.
    placeholderData: wanted?.action === 'search' ? keepPreviousData : undefined,
  });
  if (!wanted) return { items: NONE, isLoading: false, error: null };
  return { items: query.data ?? NONE, isLoading: !ready || query.isPending, error: query.error };
}
