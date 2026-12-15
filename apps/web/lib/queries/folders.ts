import type { Folder } from "@repo/api-types";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";

export const FOLDERS_KEY = ["folders"] as const;

/**
 * The reader's folders. Like the subscriptions, the app layout fetches them
 * on the server, so mounting a reader never refetches.
 */
export const foldersQuery = queryOptions({
  queryKey: FOLDERS_KEY,
  queryFn: () => api.get<Folder[]>("/folders"),
  staleTime: 0,
  refetchOnMount: false,
});

/** Reads one value out of the folders; re-renders only when it changes. */
export function useFolders<T>(select: (folders: Folder[]) => T): T | undefined {
  return useQuery({ ...foldersQuery, select }).data;
}

/** The name of the folder with this id, or null if there's none. */
export function useFolderName(folderId: string): string | null {
  return useFolders((folders) => folders.find((f) => f.id === folderId)?.name ?? null) ?? null;
}
