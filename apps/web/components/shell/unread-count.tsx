"use client";

import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";

type UnreadCountProps = { subscriptionId: string | "all" } | { folderId: string };

/**
 * Unread posts in one subscription, in a folder, or in all of them. Selects
 * only that number, so a change elsewhere doesn't re-render it. Nothing when
 * zero. The API has no folder or total counts, so they are sums.
 */
export function UnreadCount(props: UnreadCountProps) {
  const folderId = "folderId" in props ? props.folderId : null;
  const subscriptionId = "subscriptionId" in props ? props.subscriptionId : null;
  useRenderCount(folderId ? `UnreadCount:folder:${folderId}` : `UnreadCount:${subscriptionId}`);
  const count =
    useSubscriptions((subs) =>
      folderId
        ? subs.reduce((sum, s) => (s.folderId === folderId ? sum + s.unreadCount : sum), 0)
        : subscriptionId === "all"
          ? subs.reduce((sum, s) => sum + s.unreadCount, 0)
          : (subs.find((s) => s.id === subscriptionId)?.unreadCount ?? 0),
    ) ?? 0;
  if (count === 0) return null;
  return (
    <span className="nav-count text-text-3 ml-auto shrink-0 text-xs tabular-nums">
      <span aria-hidden>{count > 999 ? "999+" : count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  );
}
