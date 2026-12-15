/**
 * The river's views, each one a URL (so it survives a reload and can be
 * shared): `/`, `/unread`, `/saved`, `/feeds/:feedId`, `/folders/:folderId`,
 * and `/search?q=…`, which `feedId` or `folderId` narrows.
 */
export type View =
  | { kind: "all" }
  | { kind: "unread" }
  | { kind: "saved" }
  | { kind: "feed"; feedId: string }
  | { kind: "folder"; folderId: string }
  | ({ kind: "search" } & SearchScope);

/** What a search covers: one feed, one folder, or (empty) every blog. */
export interface SearchScope {
  feedId?: string;
  folderId?: string;
}

const FEED_PATH = /^\/feeds\/([^/]+)$/;
const FOLDER_PATH = /^\/folders\/([^/]+)$/;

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
export function scopeOf(feedId?: string | null, folderId?: string | null): SearchScope {
  if (feedId) return { feedId };
  if (folderId) return { folderId };
  return {};
}

/** What a search started from this view covers: the feed or folder on screen, else everything. */
export function searchScope(view: View | null): SearchScope {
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
export function searchHref(q: string, scope: SearchScope): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (scope.feedId) params.set("feedId", scope.feedId);
  else if (scope.folderId) params.set("folderId", scope.folderId);
  const query = params.toString();
  return query ? `/search?${query}` : "/search";
}

/**
 * What "Mark all as read" marks in a view, as the body of POST
 * /posts/mark-read, or null where it doesn't apply (Saved).
 */
export function markReadScope(
  view: View | null,
): Record<string, never> | { feedId: string } | { folderId: string } | null {
  switch (view?.kind) {
    case "all":
    case "unread":
      return {};
    case "feed":
      return { feedId: view.feedId };
    case "folder":
      return { folderId: view.folderId };
    default:
      return null;
  }
}
