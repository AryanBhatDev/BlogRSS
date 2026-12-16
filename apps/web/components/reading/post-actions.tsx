"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/kit/button";
import { Kbd } from "@/components/kit/kbd";
import { errorMessage } from "@/lib/api/error-message";
import { type PostFlags, usePost, useSetRead, useSetSaved } from "@/lib/queries/post";
import { useRenderCount } from "@/lib/render-probe";
import { useShortcutName, useShortcuts } from "@/lib/shortcuts";
import { announce } from "./announcer";

/**
 * Save, read state and the original article. Opening a post marks it read.
 * Changes show at once (optimistic) and are announced politely; a change
 * the API turns down is put back and said out loud.
 */
export function PostActions({ id }: { id: string }) {
  useRenderCount("PostActions");
  const post = usePost(id, (p): PostFlags & { url: string | null } => ({
    id: p.id,
    feedId: p.feedId,
    readAt: p.readAt,
    savedAt: p.savedAt,
    url: p.url,
  }));
  const setRead = useSetRead();
  const setSaved = useSetSaved();
  const [error, setError] = useState("");

  const change = (flag: Flag, on: boolean) => {
    if (!post) return;
    const mutation = flag === "read" ? setRead : setSaved;
    const words = WORDS[flag][on ? "on" : "off"];
    setError("");
    announce(words.done);
    mutation.mutate(
      { post, on },
      {
        onError: (e) => {
          announce("");
          setError(`Couldn't ${words.failed}. ${errorMessage(e)}`);
        },
      },
    );
  };

  // Opening marks it read, once per post: "Mark unread" sticks while it's open.
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!post || opened.current === post.id) return;
    opened.current = post.id;
    if (post.readAt === null) change("read", true);
  });

  const saved = post !== undefined && post.savedAt !== null;
  const read = post !== undefined && post.readAt !== null;
  const saveKey = useShortcutName("s");
  const readKey = useShortcutName("m");
  useShortcuts({
    s: () => change("saved", !saved),
    m: () => change("read", !read),
  });
  if (!post) return null;

  return (
    <div className="relative mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          aria-pressed={saved}
          aria-keyshortcuts={saveKey}
          onClick={() => change("saved", !saved)}
        >
          <span className="flex items-center gap-1.5">
            <BookmarkIcon filled={saved} />
            Save
            <Kbd>S</Kbd>
          </span>
        </Button>
        <Button
          variant="secondary"
          aria-keyshortcuts={readKey}
          onClick={() => change("read", !read)}
        >
          <span className="flex items-center gap-1.5">
            <UnreadIcon filled={read} />
            {/* As wide as the longer name, so the button beside it stays put. */}
            <span className="grid">
              <span className={`col-start-1 row-start-1 ${read ? "" : "invisible"}`}>
                Mark unread
              </span>
              <span className={`col-start-1 row-start-1 ${read ? "invisible" : ""}`}>
                Mark read
              </span>
            </span>
            <Kbd>M</Kbd>
          </span>
        </Button>
        {post.url && (
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="kit-button"
            data-variant="secondary"
            data-size="md"
            data-state="idle"
          >
            <span className="kit-button-label flex items-center gap-1.5">
              <ExternalIcon />
              Open original
            </span>
          </a>
        )}
      </div>
      {error && (
        // In the gap above the article, which it must not move. It fits two lines.
        <p
          role="alert"
          className="bg-bg-1 text-danger-ink absolute inset-x-0 top-full pt-1 text-xs"
        >
          {error}
        </p>
      )}
    </div>
  );
}

type Flag = "read" | "saved";

/** What is announced when a flag is turned on or off, and what failed when it couldn't be. */
const WORDS: Record<Flag, Record<"on" | "off", { done: string; failed: string }>> = {
  read: {
    on: { done: "Marked as read", failed: "mark the post as read" },
    off: { done: "Marked as unread", failed: "mark the post as unread" },
  },
  saved: {
    on: { done: "Saved", failed: "save the post" },
    off: { done: "Removed from saved", failed: "remove the post from saved" },
  },
};

const ICON = "size-4 shrink-0";

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={ICON}>
      <path
        d="M4.5 2.5h7v11L8 11l-3.5 2.5z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The river's unread dot: hollow to mark read, filled to mark unread. */
function UnreadIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={ICON}>
      <circle
        cx="8"
        cy="8"
        r="3.5"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={ICON}>
      <path
        d="M6.5 3.5h-3v9h9v-3M9.5 2.5h4v4M13.5 2.5 7.5 8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
