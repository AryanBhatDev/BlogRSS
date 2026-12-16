"use client";

import type { PostSummary } from "@repo/api-types";
import Link from "next/link";
import { type CSSProperties, useRef } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { type RiverFilter, useRiverPost } from "@/lib/queries/posts";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { fullDateTime, relativeTime } from "@/lib/time/relative-time";
import "./river.css";
import { postHref } from "@/lib/views";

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
  if (!post) return null;
  return <RiverRowView post={post} feed={feed} />;
}

type RowPost = Pick<
  PostSummary,
  | "id"
  | "title"
  | "summary"
  | "author"
  | "readAt"
  | "savedAt"
  | "publishedAt"
  | "sortAt"
  | "imageUrl"
>;

/**
 * The row itself, for the river and for the landing page's demo. A demo row
 * (`time` given) isn't a link and shows a fixed time, so it renders the same
 * on the server and in the browser.
 */
export function RiverRowView({
  post,
  feed,
  time: fixedTime,
}: {
  post: RowPost;
  feed: { title: string; color: string };
  time?: string;
}) {
  const titleRef = useRef<HTMLAnchorElement>(null);
  const micro = post.title === "";
  const title = micro ? post.summary || "Untitled post" : post.title;
  const unread = post.readAt === null;
  const time = post.publishedAt ?? post.sortAt;

  return (
    <li
      className="river-row"
      data-post-id={post.id}
      data-unread={unread || undefined}
      style={{ "--river-feed": `var(--feed-${feed.color}-dot, var(--text-4))` } as CSSProperties}
    >
      <span className="river-unread" aria-hidden={!unread}>
        {unread && <span className="sr-only">Unread</span>}
      </span>
      <div className="min-w-0 flex-1">
        {fixedTime ? (
          <span dir="auto" className={`river-title ${micro ? "line-clamp-2" : "block truncate"}`}>
            {title}
          </span>
        ) : (
          <Tooltip label={title} when={() => isTruncated(titleRef.current)}>
            <Link
              ref={titleRef}
              href={postHref(post.id)}
              dir="auto"
              className={`river-title ${micro ? "line-clamp-2" : "block truncate"}`}
            >
              {title}
            </Link>
          </Tooltip>
        )}
        <p className="text-text-3 flex min-w-0 items-center gap-1.5 text-xs">
          <FeedDot color={feed.color} />
          <span dir="auto" className="max-w-48 min-w-0 truncate">
            {feed.title}
          </span>
          {post.author && (
            <>
              <span aria-hidden className="text-text-4">
                ·
              </span>
              <span dir="auto" className="max-w-40 min-w-0 truncate">
                {post.author}
              </span>
            </>
          )}
          {!micro && post.summary && post.summary !== post.title && (
            // Takes what room is left, its dot with it: none, and both go.
            <span className="flex min-w-0 flex-1 gap-1.5 overflow-hidden max-sm:hidden">
              <span aria-hidden className="text-text-4">
                ·
              </span>
              <span dir="auto" className="min-w-0 flex-1 truncate text-left">
                {post.summary}
              </span>
            </span>
          )}
        </p>
      </div>
      {post.savedAt && <SavedMark />}
      <time
        dateTime={time}
        title={fixedTime ? undefined : fullDateTime(time)}
        className="text-text-3 shrink-0 self-start font-mono text-xs tabular-nums"
      >
        {fixedTime ?? relativeTime(time)}
      </time>
      {post.imageUrl && (
        // biome-ignore lint/performance/noImgElement: thumbnails come from any feed's host; the box is fixed at 40×40.
        <img
          src={post.imageUrl}
          alt=""
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          // Gone, but its space stays: the row doesn't move.
          onError={(event) => {
            event.currentTarget.style.visibility = "hidden";
          }}
          referrerPolicy="no-referrer"
          className="bg-bg-active size-10 shrink-0 rounded-sm object-cover"
        />
      )}
    </li>
  );
}

function SavedMark() {
  return (
    <span className="text-text-3 shrink-0 self-start">
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
        <path d="M4.5 2.5h7v11L8 11l-3.5 2.5z" fill="currentColor" />
      </svg>
      <span className="sr-only">Saved</span>
    </span>
  );
}
