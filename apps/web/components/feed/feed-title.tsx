"use client";

import { useSubscriptions } from "@/lib/queries/subscriptions";

/** The reader's title for the feed with this id, or null if they don't follow it. */
export function useFeedTitle(feedId: string): string | null {
  return useSubscriptions((subs) => subs.find((s) => s.feed.id === feedId)?.title ?? null) ?? null;
}

export function FeedTitle({ feedId }: { feedId: string }) {
  return useFeedTitle(feedId) ?? "Not in your subscriptions";
}
