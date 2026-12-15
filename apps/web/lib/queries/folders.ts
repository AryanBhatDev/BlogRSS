import type { Folder } from "@repo/api-types";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";

export const FOLDERS_KEY = ["folders"] as const;

export const foldersQuery = queryOptions({
  queryKey: FOLDERS_KEY,
  queryFn: () => api.get<Folder[]>("/folders"),
});

/** Reads one value out of the reader's folders; re-renders only when it changes. */
export function useFolders<T>(select: (folders: Folder[]) => T): T | undefined {
  return useQuery({ ...foldersQuery, select }).data;
}
