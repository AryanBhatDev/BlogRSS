import type { PostPage, PostSummary } from "@repo/api-types";
import { type InfiniteData, infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import type { Scope } from "@/lib/views";

/** Which posts a river shows: the filters of GET /posts. Empty means All. */
export interface RiverFilter extends Scope {
  unread?: boolean;
  saved?: boolean;
  q?: string;
}

/** Every river's cache entry starts with this, so one invalidation refreshes them all. */
export const POSTS_KEY = ["posts"] as const;

/** The same for each river's poll for new posts (arrivals.ts). */
export const LATEST_POSTS_KEY = ["latest-posts"] as const;

const PAGE_SIZE = 30;

function search(filter: RiverFilter, cursor: string | null): string {
  const params = new URLSearchParams();
  if (filter.feedId) params.set("feedId", filter.feedId);
  if (filter.folderId) params.set("folderId", filter.folderId);
  if (filter.unread) params.set("unread", "true");
  if (filter.saved) params.set("saved", "true");
  if (filter.q) params.set("q", filter.q);
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(PAGE_SIZE));
  return params.toString();
}

/** One page of a river; a null cursor is the newest. */
export function fetchPosts(filter: RiverFilter, cursor: string | null) {
  return api.get<PostPage>(`/posts?${search(filter, cursor)}`);
}

/** A river's pages, newest first, fetched one `nextCursor` at a time. */
export function postsQuery(filter: RiverFilter) {
  return infiniteQueryOptions({
    queryKey: [...POSTS_KEY, filter],
    queryFn: ({ pageParam }) => fetchPosts(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    // The list never moves under the reader, so nothing refetches it in the
    // background: polling holds new posts back and refreshes listed ones
    // (arrivals.ts). Only an explicit invalidation re-reads the pages, or
    // coming back to Unread or Saved, whose posts change as the reader reads.
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: (query) => Boolean(filter.unread || filter.saved) || query.state.isInvalidated,
    // One quick retry, then the river says what went wrong.
    retry: 1,
  });
}

export type Pages = InfiniteData<PostPage, string | null>;

/**
 * A river with `change` applied to every post. A page none of whose posts
 * changed, and a river none of whose pages did, stay the same objects, so
 * only what shows a changed post re-renders.
 */
export function mapPosts(river: Pages, change: (post: PostSummary) => PostSummary): Pages {
  let riverChanged = false;
  const pages = river.pages.map((page) => {
    let changed = false;
    const items = page.items.map((post) => {
      const next = change(post);
      if (next !== post) changed = true;
      return next;
    });
    if (!changed) return page;
    riverChanged = true;
    return { ...page, items };
  });
  return riverChanged ? { ...river, pages } : river;
}

/** The river's post ids in order. Re-renders only when the ids change. */
export function useRiverPostIds(filter: RiverFilter) {
  return useInfiniteQuery({
    ...postsQuery(filter),
    select: (data: Pages) => {
      // A post that moved between pages while scrolling is shown once.
      const seen = new Set<string>();
      for (const page of data.pages) for (const post of page.items) seen.add(post.id);
      return [...seen];
    },
  });
}

/**
 * One post of a river. A row reads its own post, so a change to one post
 * re-renders that row only (DESIGN-DIRECTIONS.md section 10, rule 5).
 */
export function useRiverPost(filter: RiverFilter, id: string): PostSummary | undefined {
  return useInfiniteQuery({
    ...postsQuery(filter),
    select: (data: Pages) => {
      for (const page of data.pages) {
        const post = page.items.find((p) => p.id === id);
        if (post) return post;
      }
      return undefined;
    },
  }).data;
}
