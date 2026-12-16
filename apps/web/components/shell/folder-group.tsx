"use client";

import { useId, useRef } from "react";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { setFolderOpen, useFolderOpen } from "@/lib/open-folders";
import { useFolders } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { folderHref } from "@/lib/views";
import { NavLink } from "./nav-link";
import { SubscriptionLink } from "./subscription-link";
import { UnreadCount } from "./unread-count";

/**
 * A folder in the sidebar: a link to its view with its unread count, and a
 * chevron that shows or hides its subscriptions. Open or closed as it was
 * last left on this device (`initiallyOpen`, from the server).
 */
export function FolderGroup({ id, initiallyOpen }: { id: string; initiallyOpen: boolean }) {
  useRenderCount(`FolderGroup:${id}`);
  const name = useFolders((folders) => folders.find((f) => f.id === id)?.name);
  const subIds =
    useSubscriptions((subs) => subs.filter((s) => s.folderId === id).map((s) => s.id)) ?? [];
  const open = useFolderOpen(id, initiallyOpen);
  const listId = useId();
  const nameRef = useRef<HTMLSpanElement>(null);
  if (name === undefined) return null;
  return (
    <>
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`Feeds in ${name}`}
          onClick={() => setFolderOpen(id, !open)}
          className="folder-toggle h-nav-row text-text-3 grid w-6 shrink-0 place-items-center rounded-sm"
        >
          <Chevron />
        </button>
        <Tooltip label={name} side="right" when={() => isTruncated(nameRef.current)}>
          <NavLink href={folderHref(id)} className="min-w-0 flex-1">
            <span ref={nameRef} dir="auto" className="min-w-0 flex-1 truncate text-left">
              {name}
            </span>
            <UnreadCount folderId={id} />
          </NavLink>
        </Tooltip>
      </div>
      <ul id={listId} hidden={!open} className="flex flex-col gap-0.5 pl-6">
        {subIds.map((subId) => (
          <li key={subId}>
            <SubscriptionLink id={subId} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Points right when closed, down when open (rotated in CSS). */
function Chevron() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="folder-chevron size-4" fill="none">
      <path
        d="M6 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
