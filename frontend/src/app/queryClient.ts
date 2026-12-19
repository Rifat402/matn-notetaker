import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError, isUnauthorized } from '../shared/api/http';
import { queryKeys } from '../shared/api/queryKeys';

const MAX_RETRIES = 2;

/** Client errors (4xx) will not fix themselves, so only server and network failures are retried. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < 500) return false;
  return failureCount < MAX_RETRIES;
}

/**
 * The single cache for server state. An expired session anywhere signs the
 * student out everywhere: the session entry becomes null and the route guard
 * takes over.
 */
export function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => endSessionIfUnauthorized(error) }),
    mutationCache: new MutationCache({ onError: (error) => endSessionIfUnauthorized(error) }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetry, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });

  function endSessionIfUnauthorized(error: unknown) {
    if (isUnauthorized(error)) queryClient.setQueryData(queryKeys.session, null);
  }

  return queryClient;
}
