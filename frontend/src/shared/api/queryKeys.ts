import type { AnnotationKind, ReviewDeckQuery, SourceCollection } from '@matn/contracts';

export interface NotesFilters {
  q?: string;
  bookId?: string;
  tagId?: string;
  kind?: AnnotationKind;
}

/**
 * Every server-state cache key in one place, built hierarchically so that a
 * prefix (e.g. ['annotations']) invalidates everything beneath it.
 */
export const queryKeys = {
  session: ['session'] as const,
  shelf: ['shelf'] as const,
  tags: ['tags'] as const,
  folders: ['folders'] as const,
  shamelaLibrary: (q: string) => ['shamela-library', q] as const,
  book: (bookId: string) => ['books', bookId] as const,
  toc: (bookId: string) => ['books', bookId, 'toc'] as const,
  page: (bookId: string, pageIndex: number) => ['books', bookId, 'pages', pageIndex] as const,
  bookSearch: (bookId: string, q: string) => ['books', bookId, 'search', q] as const,
  notebook: (notebookId: string) => ['notebooks', notebookId] as const,
  annotations: ['annotations'] as const,
  pageAnnotations: (bookId: string, pageIndex: number) =>
    ['annotations', 'page', bookId, pageIndex] as const,
  notesIndex: (filters: NotesFilters) => ['annotations', 'index', filters] as const,
  review: ['review'] as const,
  reviewSummary: (deck: ReviewDeckQuery) => ['review', 'summary', deck] as const,
  reviewDue: (deck: ReviewDeckQuery) => ['review', 'due', deck] as const,
  sourceLookup: (collection: SourceCollection, ref: string) => ['sources', collection, 'lookup', ref] as const,
  sourceSearch: (collection: SourceCollection, q: string) => ['sources', collection, 'search', q] as const,
};
