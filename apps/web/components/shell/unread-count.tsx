"use client";

import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";

/**
 * Unread posts in one subscription, or in all of them. Selects only that
 * number, so a change elsewhere doesn't re-render it. Nothing when zero.
 */
export function UnreadCount({ subscriptionId }: { subscriptionId: string | "all" }) {
  useRenderCount(`UnreadCount:${subscriptionId}`);
  const count =
    useSubscriptions((subs) =>
      subscriptionId === "all"
        ? subs.reduce((sum, s) => sum + s.unreadCount, 0)
        : (subs.find((s) => s.id === subscriptionId)?.unreadCount ?? 0),
    ) ?? 0;
  if (count === 0) return null;
  return (
    <span className="text-text-3 ml-auto shrink-0 text-xs tabular-nums">
      <span aria-hidden>{count > 999 ? "999+" : count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  );
}
