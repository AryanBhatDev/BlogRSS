"use client";

import { type MouseEvent, useState } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { useNewPosts } from "@/lib/queries/arrivals";
import type { RiverFilter } from "@/lib/queries/posts";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import "./river.css";

/**
 * The "3 new posts" pill (DESIGN-DIRECTIONS.md section 5). New posts wait
 * here until the reader chooses them. `onShow` runs just before they're
 * inserted. Its own leaf, so polling never re-renders the list.
 */
export function NewPosts({
  filter,
  onShow,
}: {
  filter: RiverFilter;
  onShow: (pill: HTMLElement) => void;
}) {
  const { posts, more, show } = useNewPosts(filter);
  const [added, setAdded] = useState("");
  const colors = useSubscriptions((subs) =>
    Object.fromEntries(subs.map((s) => [s.feed.id, s.color])),
  );
  const count = `${posts.length}${more ? "+" : ""}`;
  const label = `${count} new ${posts.length === 1 ? "post" : "posts"}`;
  const feedIds = [...new Set(posts.map((p) => p.feedId))].slice(0, 3);

  return (
    <>
      <div role="status" className="sr-only">
        {posts.length > 0 ? label : added}
      </div>
      {posts.length > 0 && (
        <NewPostsPill
          colors={feedIds.map((id) => colors?.[id] ?? "")}
          label={label}
          onClick={(event) => {
            onShow(event.currentTarget);
            setAdded(`${label} added`);
            show();
          }}
        />
      )}
    </>
  );
}

/** The pill itself, for the river and for the landing page's demo. */
export function NewPostsPill({
  colors,
  label,
  onClick,
  tabIndex,
}: {
  colors: string[];
  label: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  tabIndex?: number;
}) {
  return (
    <div className="river-new">
      <button type="button" className="river-new-pill" onClick={onClick} tabIndex={tabIndex}>
        {colors.map((color, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two arriving feeds may share a colour.
          <FeedDot key={i} color={color} />
        ))}
        <span className="ml-1">{label}</span>
      </button>
    </div>
  );
}
