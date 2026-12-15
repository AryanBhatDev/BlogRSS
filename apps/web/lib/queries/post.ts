import type { Post, PostPage, PostSummary, Subscription } from "@repo/api-types";
import {
  type InfiniteData,
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { POSTS_KEY } from "./posts";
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
type Pages = InfiniteData<PostPage, string | null>;

/**
 * Writes a read or saved change into every cache that shows the post: the
 * reading view, every river and, for read changes, its feed's unread count.
 * Untouched objects stay the same, so only what shows this post re-renders.
 */
function patchPost(queryClient: QueryClient, post: PostFlags, patch: Patch) {
  queryClient.setQueryData<Post>(postKey(post.id), (old) => old && { ...old, ...patch });
  queryClient.setQueriesData<Pages>({ queryKey: POSTS_KEY }, (data) => {
    if (!data) return data;
    let changed = false;
    const pages = data.pages.map((page) => {
      if (!page.items.some((p) => p.id === post.id)) return page;
      changed = true;
      return { ...page, items: page.items.map((p) => (p.id === post.id ? { ...p, ...patch } : p)) };
    });
    return changed ? { ...data, pages } : data;
  });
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
      const shown = queryClient.getQueryData<Post>(postKey(post.id));
      // An answer from before this change must not overwrite it.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: postKey(post.id) }),
        path === "read" && queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS_KEY }),
      ]);
      // Cancelling puts a query back as it was before the fetch. When the page
      // brings the post after that, it would be lost for an older copy, or none.
      if (shown && queryClient.getQueryData(postKey(post.id)) !== shown) {
        queryClient.setQueryData(postKey(post.id), shown);
      }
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
