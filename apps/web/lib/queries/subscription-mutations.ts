import type { Subscription } from "@repo/api-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { POSTS_KEY } from "./posts";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/** What PATCH /subscriptions/{id} takes: `""` resets a title or a colour to its default. */
export interface SubscriptionChanges {
  title?: string;
  color?: string;
}

/**
 * Renames or recolours a subscription. The answer replaces the subscription
 * in the cache at once, so the sidebar, the river and this page all update
 * without waiting for the refetch that re-sorts the list.
 */
export function useUpdateSubscription(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // One at a time per subscription, so the last change made is the one kept.
    scope: { id: `subscription-${id}` },
    mutationFn: (changes: SubscriptionChanges) =>
      api.patch<Subscription>(`/subscriptions/${id}`, changes),
    onSuccess: (updated) => {
      queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (subs) =>
        subs?.map((s) => (s.id === id ? updated : s)),
      );
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
    },
  });
}

/** Unsubscribes, then drops the feed from the sidebar and every river. */
export function useUnsubscribe(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.delete<void>(`/subscriptions/${id}`).catch((error) => {
        // Already unsubscribed, in another tab perhaps: what the reader asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }),
    onSuccess: () => {
      queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (subs) =>
        subs?.filter((s) => s.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
    },
  });
}
