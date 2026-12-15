"use client";

import Link from "next/link";
import { useFeedTitle } from "@/components/feed/feed-title";
import { useRenderCount } from "@/lib/render-probe";
import { useCurrentPath } from "./current-path";

const FEED_PATH = /^\/feeds\/([^/]+)$/;

/** Top-level pages that aren't a river: just their name. */
const PAGES: Record<string, string> = { "/subscriptions": "Subscriptions" };

/** Where the reader is. Parents link back; the current page is last. */
export function Breadcrumb() {
  useRenderCount("Breadcrumb");
  const feedId = useCurrentPath((path) => FEED_PATH.exec(path)?.[1] ?? null);
  const page = useCurrentPath((path) => PAGES[path] ?? null);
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
              {page ?? "All"}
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
