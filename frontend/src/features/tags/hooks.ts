import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import { createTag, deleteTag, fetchTags, renameTag } from './api';

export function useTags() {
  return useQuery({ queryKey: queryKeys.tags, queryFn: fetchTags });
}

/** Tag changes show up on annotations too, so both caches are refreshed. */
function useTagMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.tags });
      await queryClient.invalidateQueries({ queryKey: queryKeys.annotations });
    },
  });
}

export const useCreateTag = () => useTagMutation(createTag);
export const useRenameTag = () => useTagMutation(renameTag);
export const useDeleteTag = () => useTagMutation(deleteTag);
