"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useFeedTitle } from "@/components/feed/feed-title";
import { postQuery } from "@/lib/queries/post";
import { useRenderCount } from "@/lib/render-probe";
import { useCurrentPath } from "./current-path";

const FEED_PATH = /^\/feeds\/([^/]+)$/;
const POST_PATH = /^\/posts\/([^/]+)$/;

/** Where the reader is. Parents link back; the current page is last. */
export function Breadcrumb() {
  useRenderCount("Breadcrumb");
  const feedId = useCurrentPath((path) => FEED_PATH.exec(path)?.[1] ?? null);
  const postId = useCurrentPath((path) => POST_PATH.exec(path)?.[1] ?? null);
  const settings = useCurrentPath((path) => path === "/settings");
  if (postId) return <PostBreadcrumb postId={postId} />;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {feedId ? (
          <>
            <li className="shrink-0">
              <Link href="/" className="crumb-link text-text-3 rounded-xs">
                All
              </Link>
            </li>
            <li aria-hidden className="text-text-4">
              /
            </li>
            <li className="min-w-0">
              <FeedCrumb feedId={feedId} />
            </li>
          </>
        ) : (
          <li>
            <span aria-current="page" className="text-text-1 font-medium">
              {settings ? "Settings" : "All"}
            </span>
          </li>
        )}
      </ol>
    </nav>
  );
}

function FeedCrumb({ feedId }: { feedId: string }) {
  const title = useFeedTitle(feedId) ?? "Feed";
  return (
    <span aria-current="page" dir="auto" className="text-text-1 block truncate font-medium">
      {title}
    </span>
  );
}

/** A post sits under its feed: All / Feed, both links back. */
function PostBreadcrumb({ postId }: { postId: string }) {
  // Reads what the post page put in the cache; never fetches on its own.
  const feedId = useQuery({ ...postQuery(postId), select: (p) => p.feedId, enabled: false }).data;
  const title = useFeedTitle(feedId ?? "");
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        <li className="shrink-0">
          <Link href="/" className="crumb-link text-text-3 rounded-xs">
            All
          </Link>
        </li>
        {feedId && title && (
          <>
            <li aria-hidden className="text-text-4">
              /
            </li>
            <li className="min-w-0">
              <Link
                href={`/feeds/${feedId}`}
                dir="auto"
                className="crumb-link text-text-3 block truncate rounded-xs"
              >
                {title}
              </Link>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}
