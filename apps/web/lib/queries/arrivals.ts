import type { PostPage, PostSummary } from "@repo/api-types";
import {
  type QueryClient,
  type QueryKey,
  queryOptions,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  fetchPosts,
  LATEST_POSTS_KEY,
  mapPosts,
  type Pages,
  postsQuery,
  type RiverFilter,
} from "./posts";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/** How often an open river looks for new posts. The e2e build shortens it. */
const POLL_MS = Number(process.env.NEXT_PUBLIC_RIVER_POLL_MS) || 60_000;

const riverKey = (filter: RiverFilter): QueryKey => postsQuery(filter).queryKey;

/**
 * The newest page of a river, polled while the tab is visible. Kept apart
 * from the river's own pages (and outside POSTS_KEY, whose entries are all
 * infinite queries), so finding new posts never moves the list.
 */
function latestQuery(filter: RiverFilter, client: QueryClient) {
  const key = riverKey(filter);
  return queryOptions({
    queryKey: [...LATEST_POSTS_KEY, filter],
    queryFn: async () => {
      const before = client.getQueryData<Pages>(key);
      const latest = await fetchPosts(filter, null);
      // Posts already listed pick up changes made in another tab, unless
      // this tab has changed them since or is still saving a change.
      if (!client.isMutating()) {
        client.setQueryData<Pages>(key, (river) => river && refresh(river, before, latest));
      }
      return latest;
    },
    // The river has just fetched this page; the first poll comes later.
    initialData: () => client.getQueryData<Pages>(key)?.pages[0],
    initialDataUpdatedAt: () => client.getQueryState(key)?.dataUpdatedAt,
    staleTime: POLL_MS,
    // Paused while the tab is hidden, and run at once when it's back.
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: "always",
    // A failed poll says nothing: the next one tries again.
    retry: false,
  });
}

function refresh(river: Pages, before: Pages | undefined, latest: PostPage): Pages {
  const unchangedHere = new Set(before?.pages.flatMap((p) => p.items));
  const fresh = new Map(latest.items.map((p) => [p.id, p]));
  return mapPosts(river, (post) => (unchangedHere.has(post) && fresh.get(post.id)) || post);
}

const sortTime = (post: PostSummary) => Date.parse(post.sortAt);

/**
 * What finding new posts needs to know about a river: the posts it lists,
 * and how far down it has loaded (the sort time of its last post when there
 * are more pages, else -Infinity).
 */
interface Listed {
  ids: string[];
  end: number;
}

function listed(river: Pages): Listed {
  const posts = river.pages.flatMap((p) => p.items);
  const hasMore = river.pages.at(-1)?.nextCursor != null;
  const last = posts.at(-1);
  return {
    ids: posts.map((p) => p.id),
    end: hasMore && last ? sortTime(last) : Number.NEGATIVE_INFINITY,
  };
}

/**
 * The latest posts the river doesn't list. A blog can be checked hours after
 * it publishes, so a new post may belong below ones already listed. Posts
 * past the last loaded page aren't new; scrolling will reach them.
 */
function findNew(latest: PostPage, river: Listed): PostSummary[] {
  const ids = new Set(river.ids);
  return latest.items.filter((p) => !ids.has(p.id) && sortTime(p) > river.end);
}

/** Whether there may be more new posts than the latest page could hold. */
function overflows(latest: PostPage, added: PostSummary[]) {
  return latest.nextCursor !== null && added.length === latest.items.length;
}

/** The river with new posts in their places, newest first. */
function insert(river: Pages, latest: PostPage, added: PostSummary[]): Pages {
  // Posts are missing between the latest page and the river: start again
  // from the latest, and scrolling loads the rest.
  if (overflows(latest, added)) return { pages: [latest], pageParams: [null] };
  const waiting = [...added];
  const pages = river.pages.map((page, i) => {
    const items: PostSummary[] = [];
    for (const post of page.items) {
      while (waiting[0] && sortTime(waiting[0]) > sortTime(post)) {
        items.push(waiting.shift() as PostSummary);
      }
      items.push(post);
    }
    if (i === river.pages.length - 1) items.push(...waiting);
    return { ...page, items };
  });
  return { ...river, pages };
}

/** New posts found since the river loaded, held until `show` inserts them. */
export function useNewPosts(filter: RiverFilter) {
  const client = useQueryClient();
  // Only what findNew needs, so a change to a listed post's state (read,
  // saved) doesn't re-render the pill.
  const river = useInfiniteQuery({ ...postsQuery(filter), select: listed }).data;
  const latest = useQuery(latestQuery(filter, client)).data;
  // A post saved in another tab isn't a new post.
  const posts = river && latest && !filter.saved ? findNew(latest, river) : [];
  return {
    posts,
    /** More arrived than one page holds, so the count is a minimum. */
    more: latest ? posts.length > 0 && overflows(latest, posts) : false,
    show: () => {
      if (!latest) return;
      client.setQueryData<Pages>(
        riverKey(filter),
        (current) => current && insert(current, latest, findNew(latest, listed(current))),
      );
      client.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
    },
  };
}
