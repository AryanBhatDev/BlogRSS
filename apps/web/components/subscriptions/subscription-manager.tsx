"use client";

import { AnimatePresence, LayoutGroup } from "motion/react";
import { useRef, useState } from "react";
import { useFolders } from "@/lib/queries/folders";
import { useFetchingPoll, useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { FolderHeader, TopLevelHeader } from "./folder-header";
import { NewFolder } from "./new-folder";
import { SubscriptionRow } from "./subscription-row";
import "./subscriptions.css";

/**
 * Every subscription, one row each, under its folder's header, in the
 * sidebar's order. Selects only ids, so it re-renders when a blog or a folder
 * is added, removed or moved, never when a title or colour changes.
 *
 * One flat list: a blog that moves to another folder keeps its row, so it can
 * glide to its new place (and keep its focus and errors).
 */
export function SubscriptionManager() {
  useRenderCount("SubscriptionManager");
  const folderIds = useFolders((folders) => folders.map((f) => f.id)) ?? [];
  const subs = useSubscriptions((subs) => subs.map(({ id, folderId }) => ({ id, folderId }))) ?? [];
  useFetchingPoll();
  const [announcement, announce] = useState("");
  // Takes the focus when the row that had it is removed.
  const ref = useRef<HTMLDivElement>(null);
  const focusList = () => ref.current?.focus();

  const row = ({ id, folderId }: (typeof subs)[number]) => (
    <SubscriptionRow
      key={id}
      id={id}
      folderId={folderId}
      announce={announce}
      onRemoved={focusList}
    />
  );
  const topLevel = subs.filter((s) => !s.folderId || !folderIds.includes(s.folderId));
  const items = [
    ...folderIds.flatMap((id) => [
      <FolderHeader key={id} id={id} announce={announce} onRemoved={focusList} />,
      ...subs.filter((s) => s.folderId === id).map(row),
    ]),
    folderIds.length > 0 && topLevel.length > 0 && <TopLevelHeader key="top-level" />,
    ...topLevel.map(row),
  ];

  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      <NewFolder announce={announce} />
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <ul aria-label="Subscriptions">
        <LayoutGroup>
          {/* Rows never animate in on page load, only out when removed (4.6). */}
          <AnimatePresence initial={false}>{items}</AnimatePresence>
        </LayoutGroup>
      </ul>
      {subs.length === 0 && (
        <p className="text-text-3 px-4 py-6 text-sm md:px-6">You don't follow any blogs.</p>
      )}
    </div>
  );
}
