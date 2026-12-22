"use client";

import Link from "next/link";
import { useRef } from "react";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { type RiverFilter, useRiverPost } from "@/lib/queries/posts";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { postHref } from "@/lib/views";
import { RiverRowView, rowTitle } from "./river-row-view";

/**
 * The feed a post came from: the reader's subscription, or the feed's own
 * name with no colour when they no longer follow it.
 */
function useFeedLabel(feedId: string, feedTitle: string) {
  const sub = useSubscriptions((subs) => {
    const sub = subs.find((s) => s.feed.id === feedId);
    return sub ? { title: sub.title, color: sub.color } : null;
  });
  return sub ?? { title: feedTitle, color: "" };
}

/**
 * One post in the river (DESIGN-DIRECTIONS.md section 5): title (or the
 * summary of an untitled post), the feed's dot and name, author, summary,
 * time and thumbnail. Unread rows carry a dot and a heavier title.
 */
export function RiverRow({ filter, id }: { filter: RiverFilter; id: string }) {
  useRenderCount(`RiverRow:${id}`);
  const post = useRiverPost(filter, id);
  const feed = useFeedLabel(post?.feedId ?? "", post?.feedTitle ?? "");
  const titleRef = useRef<HTMLAnchorElement>(null);
  if (!post) return null;
  const { title, className } = rowTitle(post);
  return (
    <RiverRowView
      post={post}
      feed={feed}
      titleLink={
        <Tooltip label={title} when={() => isTruncated(titleRef.current)}>
          <Link ref={titleRef} href={postHref(post.id)} dir="auto" className={className}>
            {title}
          </Link>
        </Tooltip>
      }
    />
  );
}
