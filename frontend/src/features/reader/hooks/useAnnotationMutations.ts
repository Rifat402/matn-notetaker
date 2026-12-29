import type { AnnotationDto, CreateAnnotationInput, TagDto, UpdateAnnotationInput } from '@matn/contracts';
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../shared/api/queryKeys';
import { createAnnotation, deleteAnnotation, updateAnnotation } from '../api';

export const PENDING_ID_PREFIX = 'pending:';

export const isPending = (annotation: Pick<AnnotationDto, 'id'>) => annotation.id.startsWith(PENDING_ID_PREFIX);

interface PageRef {
  bookId: string;
  pageIndex: number;
}

type Snapshot = { previous: AnnotationDto[] | undefined };

/**
 * Mutations write straight into the page's annotation cache (optimistic UI,
 * like ink appearing as the pen moves) and roll back if the server refuses.
 * Summaries elsewhere — the notes index, shelf and tag counts — are refreshed after.
 */
function usePageCache({ bookId, pageIndex }: PageRef) {
  const queryClient = useQueryClient();
  const key = queryKeys.pageAnnotations(bookId, pageIndex);
  return {
    queryClient,
    async snapshot(change: (annotations: AnnotationDto[]) => AnnotationDto[]): Promise<Snapshot> {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<AnnotationDto[]>(key);
      queryClient.setQueryData<AnnotationDto[]>(key, (current = []) => change(current));
      return { previous };
    },
    restore(snapshot: Snapshot | undefined) {
      queryClient.setQueryData(key, snapshot?.previous);
    },
    replace(id: string, annotation: AnnotationDto) {
      queryClient.setQueryData<AnnotationDto[]>(key, (current = []) =>
        current.map((existing) => (existing.id === id ? annotation : existing)),
      );
    },
  };
}

function refreshSummaries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['annotations', 'index'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.shelf });
  void queryClient.invalidateQueries({ queryKey: queryKeys.tags });
}

export function useCreateAnnotation(page: PageRef) {
  const cache = usePageCache(page);
  return useMutation({
    mutationFn: (input: CreateAnnotationInput) => createAnnotation(page.bookId, page.pageIndex, input),
    onMutate: async (input) => {
      const draft = draftAnnotation(page, input);
      return { ...(await cache.snapshot((current) => [...current, draft])), draftId: draft.id };
    },
    onError: (_error, _input, context) => cache.restore(context),
    onSuccess: (annotation, _input, context) => context && cache.replace(context.draftId, annotation),
    onSettled: () => refreshSummaries(cache.queryClient),
  });
}

export function useUpdateAnnotation(page: PageRef) {
  const cache = usePageCache(page);
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateAnnotationInput }) => updateAnnotation(id, changes),
    onMutate: ({ id, changes }) => {
      const tags = cache.queryClient.getQueryData<TagDto[]>(queryKeys.tags) ?? [];
      return cache.snapshot((current) =>
        current.map((annotation) => (annotation.id === id ? applyChanges(annotation, changes, tags) : annotation)),
      );
    },
    onError: (_error, _input, context) => cache.restore(context),
    onSuccess: (annotation) => cache.replace(annotation.id, annotation),
    onSettled: () => refreshSummaries(cache.queryClient),
  });
}

export function useDeleteAnnotation(page: PageRef) {
  const cache = usePageCache(page);
  return useMutation({
    mutationFn: deleteAnnotation,
    onMutate: (id: string) => cache.snapshot((current) => current.filter((annotation) => annotation.id !== id)),
    onError: (_error, _id, context) => cache.restore(context),
    onSettled: () => refreshSummaries(cache.queryClient),
  });
}

let draftCounter = 0;

function draftAnnotation({ bookId, pageIndex }: PageRef, input: CreateAnnotationInput): AnnotationDto {
  draftCounter += 1;
  const now = new Date().toISOString();
  return {
    id: `${PENDING_ID_PREFIX}${draftCounter}`,
    bookId,
    pageIndex,
    kind: input.kind,
    color: input.color,
    startOffset: input.kind === 'ink' ? null : input.startOffset,
    endOffset: input.kind === 'ink' ? null : input.endOffset,
    inkPath: input.kind === 'ink' ? input.inkPath : null,
    body: input.body ?? null,
    tags: [],
    inReview: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function applyChanges(annotation: AnnotationDto, changes: UpdateAnnotationInput, knownTags: TagDto[]): AnnotationDto {
  return {
    ...annotation,
    color: changes.color ?? annotation.color,
    body: changes.body === undefined ? annotation.body : changes.body || null,
    tags: changes.tagIds ? knownTags.filter((tag) => changes.tagIds!.includes(tag.id)) : annotation.tags,
  };
}
