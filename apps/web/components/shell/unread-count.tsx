"use client";

import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { covers, type Scope } from "@/lib/views";

/**
 * Unread posts in a scope: one feed, a folder, or (no props) every blog.
 * Selects only that number, so a change elsewhere doesn't re-render it.
 * Nothing when zero. The API has no folder or total counts, so they are sums.
 */
export function UnreadCount({ feedId, folderId }: Scope) {
  useRenderCount(
    feedId
      ? `UnreadCount:feed:${feedId}`
      : folderId
        ? `UnreadCount:folder:${folderId}`
        : "UnreadCount:all",
  );
  const count =
    useSubscriptions((subs) =>
      subs.reduce((sum, s) => (covers({ feedId, folderId }, s) ? sum + s.unreadCount : sum), 0),
    ) ?? 0;
  if (count === 0) return null;
  return (
    <span className="nav-count text-text-3 ml-auto shrink-0 text-xs tabular-nums">
      <span aria-hidden>{count > 999 ? "999+" : count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  );
}
