"use client";

import { useRef } from "react";
import { FeedChip } from "@/components/feed/feed-chip";
import { usePost } from "@/lib/queries/post";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { prepareArticle } from "@/lib/reading/article-html";
import { useRenderCount } from "@/lib/render-probe";
import { Announcer } from "./announcer";
import { Attachments } from "./attachments";
import { FullArticle } from "./full-article";
import { PostActions } from "./post-actions";
import { PostNav } from "./post-nav";
import { usePictureSizes } from "./use-picture-sizes";
import "@/components/kit/article.css";

const longDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });

/**
 * One post in the reading view (direction.md, "Read" mode): the feed chip,
 * title, author and date in the app's sans, then the article in the
 * reader's type. Title and article share one column, so they line up.
 */
export function ReadingView({ id }: { id: string }) {
  useRenderCount("ReadingView");
  const head = usePost(id, (p) => ({
    title: p.title,
    summary: p.summary,
    feedId: p.feedId,
    feedTitle: p.feedTitle,
    author: p.author,
    time: p.publishedAt ?? p.sortAt,
  }));
  if (!head) return null;
  const untitled = head.title === "";

  return (
    <div className="px-4 py-8 md:px-6 md:py-12">
      <article aria-labelledby="post-title" className="reading-column mx-auto">
        <header className="text-sm">
          <PostFeed feedId={head.feedId} feedTitle={head.feedTitle} />
          <h1
            id="post-title"
            dir="auto"
            className={
              untitled
                ? "sr-only"
                : "text-page text-text-1 font-display mt-3 text-balance break-words"
            }
          >
            {untitled ? head.summary || "Untitled post" : head.title}
          </h1>
          <p className="text-text-3 mt-2 wrap-anywhere">
            {head.author && (
              <>
                <bdi>{head.author}</bdi>
                {/* Wraps after the dot, never before it. */}
                <span aria-hidden className="text-text-4">
                  {"\u00a0\u00a0·\u00a0 "}
                </span>
              </>
            )}
            {/* Formatted in the reader's time zone, which the server can't know. */}
            <time dateTime={head.time} className="inline-block" suppressHydrationWarning>
              {longDate.format(new Date(head.time))}
            </time>
          </p>
          <PostActions id={id} />
        </header>
        <ArticleBody id={id} />
        <FullArticle id={id} bodyId={BODY_ID} />
        <Attachments id={id} />
        <PostNav id={id} />
      </article>
      <Announcer />
    </div>
  );
}

/** The reader's name for the feed, or the feed's own once they unfollow it. */
function PostFeed({ feedId, feedTitle }: { feedId: string; feedTitle: string }) {
  const feed = useSubscriptions((subs) => {
    const sub = subs.find((s) => s.feed.id === feedId);
    return sub ? { title: sub.title, color: sub.color } : null;
  });
  return <FeedChip title={feed?.title ?? feedTitle} color={feed?.color ?? ""} />;
}

const BODY_ID = "article-body";

/** The article: the full text once loaded, else what the feed sent. */
function ArticleBody({ id }: { id: string }) {
  const html = usePost(id, (p) => prepareArticle(p.fullContent ?? p.content));
  const ref = useRef<HTMLDivElement>(null);
  usePictureSizes(ref, html);
  return (
    <div
      ref={ref}
      id={BODY_ID}
      data-article-body
      dir="auto"
      // Focusable by script only: focus lands here when the full article loads.
      tabIndex={-1}
      className="article mt-10 outline-none sm:mt-8"
      // The API sanitises every post's HTML before storing it (internal/feed/sanitize.go).
      // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitised by the API.
      dangerouslySetInnerHTML={{ __html: html ?? "" }}
    />
  );
}
