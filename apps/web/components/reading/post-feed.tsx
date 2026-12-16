"use client";

import { FeedChip } from "@/components/feed/feed-chip";
import { useSubscriptions } from "@/lib/queries/subscriptions";

/**
 * The post's feed chip: the reader's name and colour for the feed, which
 * they can change while the post is open, or the feed's own name once they
 * unfollow it.
 */
export function PostFeed({ feedId, feedTitle }: { feedId: string; feedTitle: string }) {
  const feed = useSubscriptions((subs) => {
    const sub = subs.find((s) => s.feed.id === feedId);
    return sub ? { title: sub.title, color: sub.color } : null;
  });
  return <FeedChip title={feed?.title ?? feedTitle} color={feed?.color ?? ""} />;
}
