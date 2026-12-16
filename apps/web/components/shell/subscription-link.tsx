"use client";

import { useRef } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { feedHref } from "@/lib/views";
import { NavLink } from "./nav-link";
import { UnreadCount } from "./unread-count";

/** A subscription's sidebar row: colour dot, name, unread count. */
export function SubscriptionLink({ id }: { id: string }) {
  useRenderCount(`SubscriptionLink:${id}`);
  const sub = useSubscriptions((subs) => {
    const s = subs.find((s) => s.id === id);
    return s && { title: s.title, color: s.color, feedId: s.feed.id };
  });
  const titleRef = useRef<HTMLSpanElement>(null);
  if (!sub) return null;
  return (
    <Tooltip label={sub.title} side="right" when={() => isTruncated(titleRef.current)}>
      <NavLink href={feedHref(sub.feedId)}>
        <FeedDot color={sub.color} />
        <span ref={titleRef} dir="auto" className="min-w-0 flex-1 truncate text-left">
          {sub.title}
        </span>
        <UnreadCount feedId={sub.feedId} />
      </NavLink>
    </Tooltip>
  );
}
