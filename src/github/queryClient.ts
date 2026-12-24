import { QueryClient } from '@tanstack/react-query';
import { describeError } from './describeError';

/** Holds what has been loaded from GitHub, so going back to a tab or a pull request is instant. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // GitHub lets a browser reuse an answer for a minute. Asking sooner would get the same one.
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      // GitHub said no: asking again gets the same answer and costs a request. A dropped
      // connection is worth another try.
      retry: (failures, error) => describeError(error).status === null && failures < 2,
    },
  },
});
