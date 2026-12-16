"use client";

import Link from "next/link";
import { useFolders } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { FolderGroup } from "./folder-group";
import { SubscriptionLink } from "./subscription-link";

/**
 * The sidebar's folders, then the subscriptions outside any folder. Selects
 * only their ids, so it re-renders when one is added, removed or moved,
 * never when a title or a count changes. `openFolders` are the folders open
 * on this device when the page loaded.
 */
export function SubscriptionList({ openFolders }: { openFolders: string[] }) {
  useRenderCount("SubscriptionList");
  const folderIds = useFolders((folders) => folders.map((f) => f.id)) ?? [];
  const ids = useSubscriptions((subs) => subs.filter((s) => !s.folderId).map((s) => s.id)) ?? [];
  if (ids.length === 0 && folderIds.length === 0) return null;
  return (
    <section
      aria-labelledby="sidebar-subscriptions"
      className="rail-gone mt-4 flex flex-col gap-0.5"
    >
      <div className="subscriptions-heading flex items-baseline justify-between px-2 pb-1 text-xs">
        <h2 id="sidebar-subscriptions" className="text-text-3 font-medium">
          Subscriptions
        </h2>
        <Link
          href="/subscriptions"
          aria-label="Manage subscriptions"
          className="crumb-link manage-link text-text-3 rounded-xs"
        >
          Manage
        </Link>
      </div>
      <ul className="flex flex-col gap-0.5">
        {folderIds.map((id) => (
          <li key={id}>
            <FolderGroup id={id} initiallyOpen={openFolders.includes(id)} />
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
