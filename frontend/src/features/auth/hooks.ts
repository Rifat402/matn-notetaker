import type { UserDto } from '@matn/contracts';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../shared/api/queryKeys';
import { fetchSession, register, signIn, signOut } from './api';

export function useSession() {
  return useQuery({ queryKey: queryKeys.session, queryFn: fetchSession, staleTime: Infinity });
}

/**
 * Switches the cache to another session: every other user's data is dropped,
 * but the session entry itself is updated in place so that mounted observers
 * (the route guard) see the change at once.
 */
function switchSession(queryClient: QueryClient, user: UserDto | null): void {
  queryClient.setQueryData(queryKeys.session, user);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.session[0] });
}

function useStartSession<TInput>(mutationFn: (input: TInput) => Promise<UserDto>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: (user) => switchSession(queryClient, user) });
}

export const useSignIn = () => useStartSession(signIn);
export const useRegister = () => useStartSession(register);

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOut,
    onSuccess: () => switchSession(queryClient, null),
  });
}
