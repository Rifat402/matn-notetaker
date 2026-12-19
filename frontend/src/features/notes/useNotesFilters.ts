import { ANNOTATION_KINDS, type AnnotationKind } from '@matn/contracts';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { NotesFilters } from '../../shared/api/queryKeys';

const FILTER_KEYS = ['q', 'bookId', 'tagId', 'kind'] as const;

function readKind(value: string | null): AnnotationKind | undefined {
  return (ANNOTATION_KINDS as readonly string[]).includes(value ?? '') ? (value as AnnotationKind) : undefined;
}

/**
 * The notes index filters live in the URL, so a filtered view can be
 * bookmarked, shared, and survives a reload or the back button.
 */
export function useNotesFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<NotesFilters>(
    () => ({
      q: params.get('q') || undefined,
      bookId: params.get('bookId') || undefined,
      tagId: params.get('tagId') || undefined,
      kind: readKind(params.get('kind')),
    }),
    [params],
  );

  const setFilter = useCallback(
    (key: (typeof FILTER_KEYS)[number], value: string | undefined) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  return { filters, setFilter };
}
