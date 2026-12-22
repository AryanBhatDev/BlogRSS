"use client";

import type { PostSummary } from "@repo/api-types";
import type { CSSProperties, ReactNode } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { fullDateTime, relativeTime } from "@/lib/time/relative-time";
import "./river.css";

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

/** What a row is called: its title, or an untitled post's own words, on two lines. */
export function rowTitle(post: Pick<RowPost, "title" | "summary">) {
  const micro = post.title === "";
  return {
    micro,
    title: micro ? post.summary || "Untitled post" : post.title,
    className: `river-title ${micro ? "line-clamp-2" : "block truncate"}`,
  };
}

/**
 * The row itself, for the river and for the landing page's demo. Its own
 * module with no queries, links or tooltips in it, so the landing page doesn't
 * load the app. The river passes its link as `titleLink`; a demo row has none
 * and shows a fixed `time`, so it renders the same on the server and in the
 * browser.
 */
export function RiverRowView({
  post,
  feed,
  time: fixedTime,
  titleLink,
}: {
  post: RowPost;
  feed: { title: string; color: string };
  time?: string;
  titleLink?: ReactNode;
}) {
  const { micro, title, className } = rowTitle(post);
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
        {titleLink ?? (
          <span dir="auto" className={className}>
            {title}
          </span>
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
