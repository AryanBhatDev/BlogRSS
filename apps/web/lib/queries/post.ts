import type { MarkReadResult, Post, PostSummary, Subscription } from "@repo/api-types";
import type { MarkReadRequest } from "@repo/api-types/requests";
import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import type { Scope } from "@/lib/views";
import { mapPosts, type Pages, POSTS_KEY, postsQuery, type RiverFilter } from "./posts";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/** One post with its article, as the reading view shows it. */
export const postKey = (id: string) => ["post", id] as const;

export function postQuery(id: string) {
  return queryOptions({
    queryKey: postKey(id),
    queryFn: () => api.get<Post>(`/posts/${id}`),
  });
}

/** Reads one value of a post; the component re-renders only when it changes. */
export function usePost<T>(id: string, select: (post: Post) => T): T | undefined {
  return useQuery({ ...postQuery(id), select }).data;
}

/**
 * Fetches the article from the post's own page. The post keeps its read and
 * saved state, which may have changed while this was on its way.
 */
export function useLoadFullArticle(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Post>(`/posts/${id}/full-content`),
    onSuccess: ({ fullContent }) => {
      queryClient.setQueryData<Post>(postKey(id), (old) => old && { ...old, fullContent });
    },
  });
}

type Patch = Partial<Pick<PostSummary, "readAt" | "savedAt">>;
/** What a read or saved change needs to know about the post. */
export type PostFlags = Pick<PostSummary, "id" | "feedId" | "readAt" | "savedAt">;

/**
 * Writes a read or saved change into every cache that shows the post: the
 * reading view, every river and, for read changes, its feed's unread count.
 * Untouched objects stay the same, so only what shows this post re-renders.
 */
function patchPost(queryClient: QueryClient, post: PostFlags, patch: Patch) {
  queryClient.setQueryData<Post>(postKey(post.id), (old) => old && { ...old, ...patch });
  queryClient.setQueriesData<Pages>(
    { queryKey: POSTS_KEY },
    (data) => data && mapPosts(data, (p) => (p.id === post.id ? { ...p, ...patch } : p)),
  );
  if ("readAt" in patch && (patch.readAt === null) !== (post.readAt === null)) {
    const delta = patch.readAt === null ? 1 : -1;
    queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (subs) =>
      subs?.map((s) =>
        s.feed.id === post.feedId ? { ...s, unreadCount: Math.max(0, s.unreadCount + delta) } : s,
      ),
    );
  }
}

/**
 * Sets one flag of a post through PUT or DELETE `/posts/{id}/<path>`,
 * optimistically. Changes to one post run in order, so a quick "mark
 * unread" can't land before the "read" it follows. A failure puts the post
 * back and refetches the lists.
 */
function useFlag(path: "read" | "saved", field: "readAt" | "savedAt") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["post-flag", path],
    scope: { id: `post-${path}` },
    mutationFn: ({ post, on }: { post: PostFlags; on: boolean }) =>
      on ? api.put(`/posts/${post.id}/${path}`) : api.delete(`/posts/${post.id}/${path}`),
    onMutate: async ({ post, on }) => {
      // Cancelling puts a query back as it was before the fetch. On a page
      // load that can be before the server's post arrived. Writing the post
      // first makes it what is put back, so the view never blinks out.
      queryClient.setQueryData<Post>(postKey(post.id), (shown) => shown);
      // An answer from before this change must not overwrite it.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: postKey(post.id) }),
        path === "read" && queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS_KEY }),
      ]);
      const before = queryClient.getQueryData<Post>(postKey(post.id)) ?? post;
      patchPost(queryClient, before, { [field]: on ? new Date().toISOString() : null });
      return { before };
    },
    onError: (_error, { post }, context) => {
      const now = queryClient.getQueryData<Post>(postKey(post.id)) ?? post;
      if (context) patchPost(queryClient, now, { [field]: context.before[field] });
      void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
    },
    onSettled: () => {
      // The counts come from the server once the last change is in.
      if (path === "read" && queryClient.isMutating({ mutationKey: ["post-flag", path] }) === 1) {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
      }
    },
  });
}

export const useSetRead = () => useFlag("read", "readAt");
export const useSetSaved = () => useFlag("saved", "savedAt");

/**
 * Marks every unread post in scope as read, up to the newest post listed in
 * `river`, the river on screen: posts held behind "N new posts" haven't been
 * seen, so they stay unread. Shows them read straight away (counts and
 * rows), then refetches both so the server has the last word. Like the API,
 * it covers only blogs the reader follows.
 */
export async function markAllRead(
  queryClient: QueryClient,
  scope: Scope,
  river: RiverFilter,
): Promise<MarkReadResult> {
  const listed = queryClient.getQueryData<Pages>(postsQuery(river).queryKey);
  const upTo = listed?.pages
    .flatMap((page) => page.items)
    .reduce<string | undefined>(
      (newest, p) => (!newest || Date.parse(p.sortAt) > Date.parse(newest) ? p.sortAt : newest),
      undefined,
    );
  const request: MarkReadRequest = { ...scope, upTo };
  const result = await api.post<MarkReadResult>("/posts/mark-read", request);

  // A refetch already on its way would bring the old read state back.
  await Promise.all([
    queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS_KEY }),
    queryClient.cancelQueries({ queryKey: POSTS_KEY }),
  ]);
  const subs = queryClient.getQueryData<Subscription[]>(SUBSCRIPTIONS_KEY) ?? [];
  const inScope = (s: Subscription) =>
    scope.feedId ? s.feed.id === scope.feedId : !scope.folderId || s.folderId === scope.folderId;
  const feedIds = new Set(subs.filter(inScope).map((s) => s.feed.id));
  const seen = (p: PostSummary) => !upTo || Date.parse(p.sortAt) <= Date.parse(upTo);
  const now = new Date().toISOString();

  queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (old) =>
    old?.map((s) => (inScope(s) && s.unreadCount > 0 ? { ...s, unreadCount: 0 } : s)),
  );
  queryClient.setQueriesData<Pages>(
    { queryKey: POSTS_KEY },
    (data) =>
      data &&
      mapPosts(data, (p) =>
        p.readAt || !feedIds.has(p.feedId) || !seen(p) ? p : { ...p, readAt: now },
      ),
  );
  void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
  void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
  return result;
}
