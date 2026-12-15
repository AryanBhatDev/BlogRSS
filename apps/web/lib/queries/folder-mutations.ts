import type { Folder, Subscription } from "@repo/api-types";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import { FOLDERS_KEY } from "./folders";
import { refreshFolderRivers } from "./subscription-mutations";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/** Puts a new or renamed folder in its place by name, then asks the API to confirm. */
function putFolder(queryClient: QueryClient, folder: Folder) {
  queryClient.setQueryData<Folder[]>(
    FOLDERS_KEY,
    (folders) => folders && [...folders.filter((f) => f.id !== folder.id), folder].sort(byName),
  );
  void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
}

const byName = (a: Folder, b: Folder) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());

export function useCreateFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post<Folder>("/folders", { name }),
    onSuccess: (folder) => putFolder(queryClient, folder),
  });
}

export function useRenameFolder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.patch<Folder>(`/folders/${id}`, { name }),
    onSuccess: (folder) => putFolder(queryClient, folder),
  });
}

/** Deletes a folder. Its subscriptions stay, at the top level. */
export function useDeleteFolder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.delete<void>(`/folders/${id}`).catch((error) => {
        // Already deleted, in another tab perhaps: what the reader asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }),
    onSuccess: () => {
      queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (subs) =>
        subs?.map((s) => (s.folderId === id ? { ...s, folderId: null } : s)),
      );
      queryClient.setQueryData<Folder[]>(FOLDERS_KEY, (folders) =>
        folders?.filter((f) => f.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
      void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
      void refreshFolderRivers(queryClient);
    },
  });
}
