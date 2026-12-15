"use client";

import type { MarkReadResult, PostPage, Subscription } from "@repo/api-types";
import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Button, type ButtonState } from "@/components/kit/button";
import { useCurrentPath } from "@/components/shell/current-path";
import { api } from "@/lib/api/browser";
import { errorMessage } from "@/lib/api/error-message";
import { duration } from "@/lib/design/motion";
import { POSTS_KEY } from "@/lib/queries/posts";
import { SUBSCRIPTIONS_KEY, useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { markReadScope, viewAt } from "@/lib/views";
import "./mark-all-read.css";

type Scope = NonNullable<ReturnType<typeof markReadScope>>;

/**
 * "Mark all as read" for the view on screen: the whole river, a feed or a
 * folder. A header leaf that re-renders only when the scope changes; none in
 * Saved or before the first blog, where it has nothing to act on.
 */
export function MarkAllRead() {
  useRenderCount("MarkAllRead");
  const scope = useCurrentPath((path) => {
    const s = markReadScope(viewAt(path));
    return s && JSON.stringify(s);
  });
  const follows = useSubscriptions((subs) => subs.length > 0);
  if (!scope || !follows) return null;
  // A new scope starts clean: no leftover report from the last view.
  return <MarkAllReadButton key={scope} scope={JSON.parse(scope) as Scope} />;
}

// As long as a toast (DESIGN-DIRECTIONS.md 4.8).
const HOLD_REPORT_MS = 4000;
const HOLD_ERROR_MS = 8000;

function MarkAllReadButton({ scope }: { scope: Scope }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<ButtonState>("idle");
  const [report, setReport] = useState<{ text: string; shown: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  async function markAll() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setState("pending");
    setReport(null);
    setError(null);
    let result: MarkReadResult;
    try {
      result = await api.post<MarkReadResult>("/posts/mark-read", scope);
    } catch (e) {
      setState("idle");
      setError(`Couldn't mark posts as read. ${errorMessage(e)}`);
      later(HOLD_ERROR_MS, () => setError(null));
      return;
    }
    await showRead(queryClient, scope);
    setState("success");
    setReport({ text: reportText(result.marked), shown: true });
    later(duration.success * 1000, () => setState("idle"));
    later(HOLD_REPORT_MS, () => setReport((r) => r && { ...r, shown: false }));
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      {/* Always mounted, so the report is announced when it arrives. */}
      <p
        role="status"
        className="mark-all-note mark-all-report text-text-3 min-w-0 text-sm lg:truncate"
        data-shown={report?.shown ?? false}
        // Once faded out it's gone: no space taken, nothing left to read out.
        onTransitionEnd={() => setReport((r) => (r?.shown ? r : null))}
      >
        {report?.text}
      </p>
      {error && (
        <p
          role="alert"
          className="mark-all-note text-danger-ink min-w-0 text-sm lg:truncate"
          title={error}
        >
          {error}
        </p>
      )}
      <Button
        variant="secondary"
        state={state}
        onClick={markAll}
        className="header-action shrink-0"
      >
        <CheckAllIcon />
        <span className="max-md:sr-only">Mark all as read</span>
      </Button>
    </div>
  );
}

/** Two ticks: the button's face on phones, where its label doesn't fit. */
function CheckAllIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 md:hidden" fill="none">
      <path
        d="M1.5 8.5l3 3 5.5-6.5M7.5 11l.5.5L14.5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function reportText(marked: number): string {
  if (marked === 0) return "No unread posts to mark";
  return `Marked ${marked} ${marked === 1 ? "post" : "posts"} as read`;
}

type Pages = InfiniteData<PostPage, string | null>;

/**
 * Shows the marked posts as read straight away (counts and rows), then
 * refetches both so the server has the last word. Like the API, it covers only
 * blogs the reader follows.
 */
async function showRead(queryClient: ReturnType<typeof useQueryClient>, scope: Scope) {
  // A refetch already on its way would bring the old read state back.
  await Promise.all([
    queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS_KEY }),
    queryClient.cancelQueries({ queryKey: POSTS_KEY }),
  ]);
  const subs = queryClient.getQueryData<Subscription[]>(SUBSCRIPTIONS_KEY) ?? [];
  const inScope = (s: Subscription) =>
    "feedId" in scope
      ? s.feed.id === scope.feedId
      : "folderId" in scope
        ? s.folderId === scope.folderId
        : true;
  const feedIds = new Set(subs.filter(inScope).map((s) => s.feed.id));
  const now = new Date().toISOString();

  queryClient.setQueryData<Subscription[]>(SUBSCRIPTIONS_KEY, (old) =>
    old?.map((s) => (inScope(s) && s.unreadCount > 0 ? { ...s, unreadCount: 0 } : s)),
  );
  queryClient.setQueriesData<Pages>({ queryKey: POSTS_KEY }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((p) =>
              p.readAt || !feedIds.has(p.feedId) ? p : { ...p, readAt: now },
            ),
          })),
        }
      : data,
  );
  void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
  void queryClient.invalidateQueries({ queryKey: POSTS_KEY });
}
