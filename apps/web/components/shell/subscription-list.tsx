"use client";

import { useFolders } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { FolderGroup } from "./folder-group";
import { SubscriptionLink } from "./subscription-link";

/**
 * The sidebar's folders, then the subscriptions outside any folder. Selects
 * only their ids, so it re-renders when one is added, removed or moved,
 * never when a title or a count changes.
 */
export function SubscriptionList() {
  useRenderCount("SubscriptionList");
  const folderIds = useFolders((folders) => folders.map((f) => f.id)) ?? [];
  const ids = useSubscriptions((subs) => subs.filter((s) => !s.folderId).map((s) => s.id)) ?? [];
  if (ids.length === 0 && folderIds.length === 0) return null;
  return (
    <section aria-labelledby="sidebar-subscriptions" className="mt-4 flex flex-col gap-0.5">
      <h2 id="sidebar-subscriptions" className="text-text-3 px-2 pb-1 text-xs font-medium">
        Subscriptions
      </h2>
      <ul className="flex flex-col gap-0.5">
        {folderIds.map((id) => (
          <li key={id}>
            <FolderGroup id={id} />
          </li>
        ))}
        {ids.map((id) => (
          <li key={id}>
            <SubscriptionLink id={id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
