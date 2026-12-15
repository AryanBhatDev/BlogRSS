"use client";

import { useFeedTitle } from "@/components/feed/feed-title";
import { useCurrentPath } from "@/components/shell/current-path";
import { useFolderName } from "@/lib/queries/folders";
import { type Scope, searchScope, viewAt } from "@/lib/views";

/** What a search started from the page on screen covers. */
export function useSearchScope(): Scope {
  return useCurrentPath((path, query) => searchScope(viewAt(path, query)));
}

/** The name of the feed or folder a search covers; null when it's every blog. */
export function useScopeName({ feedId, folderId }: Scope): string | null {
  const feedTitle = useFeedTitle(feedId ?? "");
  const folderName = useFolderName(folderId ?? "");
  if (feedId) return feedTitle ?? "Unfollowed blog";
  if (folderId) return folderName ?? "Deleted folder";
  return null;
}
