import type { Subscription } from "@repo/api-types";
import {
  type QueryClient,
  type QueryFilters,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { LATEST_POSTS_KEY, POSTS_KEY, type RiverFilter } from "./posts";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/**
 * Forgets the folder views read so far once a folder's blogs change, so none
 * opens on posts that have left it; one on screen reads its posts again. Other
 * rivers don't depend on folders, and keep their place.
 */
export function refreshFolderRivers(queryClient: QueryClient) {
  const folderRivers: QueryFilters = {
    predicate: ({ queryKey: [name, filter] }) =>
      (name === POSTS_KEY[0] || name === LATEST_POSTS_KEY[0]) &&
      (filter as RiverFilter | undefined)?.folderId !== undefined,
  };
  queryClient.removeQueries({ ...folderRivers, type: "inactive" });
  void queryClient.invalidateQueries(folderRivers);
}

/** What PATCH /subscriptions/{id} takes: `""` resets a title or a colour to its default. */
export interface SubscriptionChanges {
  title?: string;
  color?: string;
  /** The folder to move it to, or null for the top level. */
  folderId?: string | null;
}

/**
 * Renames, recolours or moves a subscription. The answer replaces the subscription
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
    onSuccess: (updated, changes) => {
      queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (subs) =>
        subs?.map((s) => (s.id === id ? updated : s)),
      );
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
      if (changes.folderId !== undefined) refreshFolderRivers(queryClient);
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
