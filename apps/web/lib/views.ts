/**
 * The river's views, each one a URL (so it survives a reload and can be
 * shared): `/`, `/unread`, `/saved`, `/feeds/:feedId`, `/folders/:folderId`.
 */
export type View =
  | { kind: "all" }
  | { kind: "unread" }
  | { kind: "saved" }
  | { kind: "feed"; feedId: string }
  | { kind: "folder"; folderId: string };

const FEED_PATH = /^\/feeds\/([^/]+)$/;
const FOLDER_PATH = /^\/folders\/([^/]+)$/;

/** The view at this path, or null for pages that aren't a river. */
export function viewAt(path: string): View | null {
  if (path === "/") return { kind: "all" };
  if (path === "/unread") return { kind: "unread" };
  if (path === "/saved") return { kind: "saved" };
  const feedId = FEED_PATH.exec(path)?.[1];
  if (feedId) return { kind: "feed", feedId };
  const folderId = FOLDER_PATH.exec(path)?.[1];
  if (folderId) return { kind: "folder", folderId };
  return null;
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
