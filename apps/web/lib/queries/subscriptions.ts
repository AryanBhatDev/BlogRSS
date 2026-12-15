import type { Subscription } from "@repo/api-types";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";

export const SUBSCRIPTIONS_KEY = ["subscriptions"] as const;

/**
 * The reader's subscriptions, with their unread counts. The app layout
 * fetches them on the server, so mounting a reader never refetches; they
 * refresh when the reader comes back to the tab or the network returns.
 */
export const subscriptionsQuery = queryOptions({
  queryKey: SUBSCRIPTIONS_KEY,
  queryFn: () => api.get<Subscription[]>("/subscriptions"),
  staleTime: 0,
  refetchOnMount: false,
});

/**
 * While a feed is waiting for its first fetch, asks again every 5 seconds, so
 * its "Fetching…" resolves by itself. Reads only a constant (TanStack Query
 * re-renders on every change when nothing is read), so it never re-renders.
 */
export function useFetchingPoll(): null | undefined {
  return useQuery({
    ...subscriptionsQuery,
    select: () => null,
    refetchInterval: (query) =>
      query.state.data?.some((s) => s.feed.lastFetchedAt === null) ? 5_000 : false,
  }).data;
}

/**
 * Reads one value out of the subscriptions. The component re-renders only
 * when that value changes (DESIGN-DIRECTIONS.md section 10, rule 5).
 */
export function useSubscriptions<T>(select: (subscriptions: Subscription[]) => T): T | undefined {
  return useQuery({ ...subscriptionsQuery, select }).data;
}
