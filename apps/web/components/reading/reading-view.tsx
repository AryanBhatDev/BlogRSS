import type { Post } from "@repo/api-types";
import { Announcer } from "./announcer";
import { ArticleBody } from "./article-body";
import { Attachments } from "./attachments";
import { FullArticle } from "./full-article";
import { PostActions } from "./post-actions";
import { PostDate } from "./post-date";
import { PostFeed } from "./post-feed";
import { PostNav } from "./post-nav";
import "@/components/kit/article.css";

const BODY_ID = "article-body";

/**
 * One post in the reading view (direction.md, "Read" mode): the feed chip,
 * title, author and date in the app's sans, then the article in the
 * reader's type. Title and article share one column, so they line up.
 *
 * A Server Component (DESIGN-DIRECTIONS.md 10.3): the title and author never
 * change while the post is open. What does (the feed chip, the date in the
 * reader's time zone, the actions, the article and the links on) are client
 * leaves that read the post from the query cache.
 */
export function ReadingView({ post }: { post: Post }) {
  const untitled = post.title === "";
  return (
    <div className="px-4 py-8 md:px-6 md:py-12">
      <article aria-labelledby="post-title" className="reading-column mx-auto">
        <header className="text-sm">
          <PostFeed feedId={post.feedId} feedTitle={post.feedTitle} />
          <h1
            id="post-title"
            dir="auto"
            className={
              untitled
                ? "sr-only"
                : "text-page text-text-1 font-display mt-3 text-balance break-words"
            }
          >
            {untitled ? post.summary || "Untitled post" : post.title}
          </h1>
          <p className="text-text-3 mt-2 wrap-anywhere">
            {post.author && (
              <>
                <bdi>{post.author}</bdi>
                {/* Wraps after the dot, never before it. */}
                <span aria-hidden className="text-text-4">
                  {"  ·  "}
                </span>
              </>
            )}
            <PostDate iso={post.publishedAt ?? post.sortAt} />
          </p>
          <PostActions id={post.id} />
        </header>
        <ArticleBody id={post.id} bodyId={BODY_ID} />
        <FullArticle id={post.id} bodyId={BODY_ID} />
        <Attachments id={post.id} />
        <PostNav id={post.id} />
      </article>
      <Announcer />
    </div>
  );
}
