import type { OPMLImportResult } from "@repo/api-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/browser";
import { FOLDERS_KEY } from "./folders";
import { POSTS_KEY } from "./posts";
import { SUBSCRIPTIONS_KEY } from "./subscriptions";

/**
 * Subscribes to every blog in an OPML file. Pending until the sidebar shows
 * them, so the report and what it reports on appear together.
 */
export function useImportOpml() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.post<OPMLImportResult>("/opml", file),
    // After a failure too: the API may have added some blogs before it.
    onSettled: () => {
      // Blogs BlogRSS already knows bring their posts with them.
      void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY }),
        queryClient.invalidateQueries({ queryKey: FOLDERS_KEY }),
      ]);
    },
  });
}

/** Saves the reader's blogs and folders as an OPML file on their device. */
export function useExportOpml() {
  return useMutation({
    mutationFn: async () => {
      const url = URL.createObjectURL(await api.download("/opml"));
      const link = document.createElement("a");
      link.href = url;
      link.download = "blogrss-subscriptions.opml";
      link.click();
      // Safari reads the file a moment after the click.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
  });
}
