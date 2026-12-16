import type { RiverFilter } from "@/lib/queries/posts";

/**
 * The river's views, each one a URL (so it survives a reload and can be
 * shared): `/`, `/unread`, `/saved`, `/feeds/:feedId`, `/folders/:folderId`,
 * and `/search?q=…`, which `feedId` or `folderId` narrows. A post is
 * `/posts/:postId`. Every one of these URLs is built and read here.
 */
export type View =
  | { kind: "all" }
  | { kind: "unread" }
  | { kind: "saved" }
  | { kind: "feed"; feedId: string }
  | { kind: "folder"; folderId: string }
  | ({ kind: "search" } & Scope);

/**
 * Which blogs something covers (a search, a river, "Mark all as read"): one
 * feed, one folder, or (empty) every blog.
 */
export interface Scope {
  feedId?: string;
  folderId?: string;
}

/** Whether a subscription is one of the blogs a scope covers. */
export function covers(
  scope: Scope,
  sub: { feed: { id: string }; folderId: string | null },
): boolean {
  if (scope.feedId) return sub.feed.id === scope.feedId;
  return !scope.folderId || sub.folderId === scope.folderId;
}

const FEED_PATH = /^\/feeds\/([^/]+)$/;
const FOLDER_PATH = /^\/folders\/([^/]+)$/;
const POST_PATH = /^\/posts\/([^/]+)$/;

export const feedHref = (feedId: string) => `/feeds/${feedId}`;
export const folderHref = (folderId: string) => `/folders/${folderId}`;
export const postHref = (postId: string) => `/posts/${postId}`;

/** The post open at this path, if any. */
export function postIdAt(path: string): string | null {
  return POST_PATH.exec(path)?.[1] ?? null;
}

/** The view at this path and query string, or null for pages that aren't a river. */
export function viewAt(path: string, query = ""): View | null {
  if (path === "/search") {
    const params = new URLSearchParams(query);
    return { kind: "search", ...scopeOf(params.get("feedId"), params.get("folderId")) };
  }
  if (path === "/") return { kind: "all" };
  if (path === "/unread") return { kind: "unread" };
  if (path === "/saved") return { kind: "saved" };
  const feedId = FEED_PATH.exec(path)?.[1];
  if (feedId) return { kind: "feed", feedId };
  const folderId = FOLDER_PATH.exec(path)?.[1];
  if (folderId) return { kind: "folder", folderId };
  return null;
}

/** A scope from a URL's values. A feed wins over a folder. */
export function scopeOf(feedId?: string | null, folderId?: string | null): Scope {
  if (feedId) return { feedId };
  if (folderId) return { folderId };
  return {};
}

/** What a search started from this view covers: the feed or folder on screen, else everything. */
export function searchScope(view: View | null): Scope {
  switch (view?.kind) {
    case "feed":
      return { feedId: view.feedId };
    case "folder":
      return { folderId: view.folderId };
    case "search":
      return scopeOf(view.feedId, view.folderId);
    default:
      return {};
  }
}

/** The search view's URL. */
export function searchHref(q: string, scope: Scope): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (scope.feedId) params.set("feedId", scope.feedId);
  else if (scope.folderId) params.set("folderId", scope.folderId);
  const query = params.toString();
  return query ? `/search?${query}` : "/search";
}

/**
 * What "Mark all as read" covers in a view, and the river on screen there
 * (whose newest post is the last one the reader has seen); null where it
 * doesn't apply (Saved, a search, a post).
 */
export function markReadTarget(view: View | null): { scope: Scope; river: RiverFilter } | null {
  switch (view?.kind) {
    case "all":
      return { scope: {}, river: {} };
    case "unread":
      return { scope: {}, river: { unread: true } };
    case "feed":
      return { scope: { feedId: view.feedId }, river: { feedId: view.feedId } };
    case "folder":
      return { scope: { folderId: view.folderId }, river: { folderId: view.folderId } };
    default:
      return null;
  }
}
