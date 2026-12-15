"use client";

import type { Post } from "@repo/api-types";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useSyncExternalStore } from "react";
import { useFeedTitle } from "@/components/feed/feed-title";
import { useFolderName } from "@/lib/queries/folders";
import { postKey } from "@/lib/queries/post";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { type View, viewAt } from "@/lib/views";
import { useCurrentPath } from "./current-path";

const POST_PATH = /^\/posts\/([^/]+)$/;

/** Pages that aren't a river or a post: just their name. */
const PAGES: Record<string, string> = {
  "/settings": "Settings",
  "/subscriptions": "Subscriptions",
};

/**
 * Where the reader is. Parents link back; the current page is last: All,
 * Unread, Saved, All / folder, All / feed, or All / folder / feed. A search
 * sits under the feed or folder it covers.
 */
export function Breadcrumb() {
  useRenderCount("Breadcrumb");
  const postId = useCurrentPath((path) => POST_PATH.exec(path)?.[1] ?? null);
  const page = useCurrentPath((path) => PAGES[path] ?? null);
  // A string, so the store hands back the same value until the view changes.
  const key = useCurrentPath((path, query) =>
    JSON.stringify(viewAt(path, query) ?? { kind: "all" }),
  );
  const view = JSON.parse(key) as View;
  if (postId) return <PostBreadcrumb postId={postId} />;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="crumbs flex min-w-0 items-center gap-1.5 text-sm">
        {view.kind === "feed" ? (
          <>
            <Parent href="/">All</Parent>
            <FeedFolderCrumb feedId={view.feedId} />
            <Current>
              <FeedName feedId={view.feedId} />
            </Current>
          </>
        ) : view.kind === "folder" ? (
          <>
            <Parent href="/">All</Parent>
            <Current>
              <FolderName folderId={view.folderId} />
            </Current>
          </>
        ) : view.kind === "search" ? (
          <>
            {view.feedId ? (
              <>
                <Parent href="/">All</Parent>
                <FeedFolderCrumb feedId={view.feedId} />
                <Parent href={`/feeds/${view.feedId}`}>
                  <FeedName feedId={view.feedId} />
                </Parent>
              </>
            ) : view.folderId ? (
              <>
                <Parent href="/">All</Parent>
                <Parent href={`/folders/${view.folderId}`}>
                  <FolderName folderId={view.folderId} />
                </Parent>
              </>
            ) : null}
            <Current>Search</Current>
          </>
        ) : (
          <Current>
            {page ?? (view.kind === "unread" ? "Unread" : view.kind === "saved" ? "Saved" : "All")}
          </Current>
        )}
      </ol>
    </nav>
  );
}

function Parent({ href, children }: { href: string; children: ReactNode }) {
  return (
    <>
      <li className="crumb-parent max-w-20 min-w-0 shrink-0 lg:max-w-40">
        <Link href={href} dir="auto" className="crumb-link text-text-3 block truncate rounded-xs">
          {children}
        </Link>
      </li>
      <li aria-hidden className="crumb-sep text-text-4">
        /
      </li>
    </>
  );
}

function Current({ children }: { children: ReactNode }) {
  return (
    <li className="min-w-0">
      <span aria-current="page" dir="auto" className="text-text-1 block truncate font-medium">
        {children}
      </span>
    </li>
  );
}

/** The folder a feed sits in, as a parent crumb; nothing at the top level. */
function FeedFolderCrumb({ feedId }: { feedId: string }) {
  const folderId = useSubscriptions((subs) => subs.find((s) => s.feed.id === feedId)?.folderId);
  const name = useFolderName(folderId ?? "");
  if (!folderId || !name) return null;
  return <Parent href={`/folders/${folderId}`}>{name}</Parent>;
}

function FeedName({ feedId }: { feedId: string }) {
  return useFeedTitle(feedId) ?? "Feed";
}

function FolderName({ folderId }: { folderId: string }) {
  return useFolderName(folderId) ?? "Folder";
}

/**
 * The feed of the post the page put in the cache. It only looks: useQuery
 * would add an empty entry before the page hydrates, and the article would
 * then be missing from the first HTML and lost when a fetch is cancelled.
 */
function useCachedPostFeed(postId: string) {
  const client = useQueryClient();
  return useSyncExternalStore(
    (onChange) => client.getQueryCache().subscribe(onChange),
    () => client.getQueryData<Post>(postKey(postId))?.feedId,
    () => undefined,
  );
}

/** A post sits under its feed: All / Feed, both links back. */
function PostBreadcrumb({ postId }: { postId: string }) {
  const feedId = useCachedPostFeed(postId);
  const title = useFeedTitle(feedId ?? "");
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="crumbs flex min-w-0 items-center gap-1.5 text-sm">
        <li className="shrink-0">
          <Link href="/" className="crumb-link text-text-3 block rounded-xs">
            All
          </Link>
        </li>
        {feedId && title && (
          <>
            <li aria-hidden className="crumb-sep text-text-4">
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
