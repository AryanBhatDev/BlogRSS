"use client";

import { useFeedTitle } from "@/components/feed/feed-title";
import { useCurrentPath } from "@/components/shell/current-path";
import { useFolderName } from "@/lib/queries/folders";
import { type SearchScope, searchScope, viewAt } from "@/lib/views";

/** What a search started from the page on screen covers. */
export function useSearchScope(): SearchScope {
  // A string, so the store hands back the same value until the scope changes.
  const key = useCurrentPath((path, query) => JSON.stringify(searchScope(viewAt(path, query))));
  return JSON.parse(key) as SearchScope;
}

/** The name of the feed or folder a search covers; null when it's every blog. */
export function useScopeName({ feedId, folderId }: SearchScope): string | null {
  const feedTitle = useFeedTitle(feedId ?? "");
  const folderName = useFolderName(folderId ?? "");
  if (feedId) return feedTitle ?? "Unfollowed blog";
  if (folderId) return folderName ?? "Deleted folder";
  return null;
}
