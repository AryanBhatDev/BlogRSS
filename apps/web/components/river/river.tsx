"use client";

import { type ReactNode, useEffect, useState } from "react";
import { type RiverFilter, useRiverPostIds } from "@/lib/queries/posts";
import { useRenderCount } from "@/lib/render-probe";
import { RiverError } from "./river-error";
import { RiverRow } from "./river-row";
import { RiverSkeleton } from "./river-skeleton";

/**
 * A river of posts, newest first, loading the next page as the reader nears
 * the end. It renders the list of ids only; each row reads its own post.
 */
export function River({
  filter,
  emptyText = "No posts here yet.",
  empty,
}: {
  filter: RiverFilter;
  emptyText?: string;
  /** Shown instead of emptyText's line, for an empty state of its own. */
  empty?: ReactNode;
}) {
  useRenderCount("River");
  const query = useRiverPostIds(filter);
  const ids = query.data;
  // Fields are read only where they're shown: TanStack Query re-renders for
  // the fields read, so a background refresh that changes no ids doesn't
  // re-render the river.
  if (!ids) {
    return query.isPending || query.isFetching ? (
      <RiverSkeleton label="Loading posts" />
    ) : (
      <RiverError error={query.error ?? new Error("")} onRetry={() => query.refetch()} />
    );
  }

  return (
    <>
      {ids.length === 0 ? (
        (empty ?? <p className="text-text-3 px-4 py-6 md:px-6">{emptyText}</p>)
      ) : (
        <ul aria-label="Posts">
          {ids.map((id) => (
            <RiverRow key={id} filter={filter} id={id} />
          ))}
        </ul>
      )}
      <RiverEnd filter={filter} />
    </>
  );
}

/**
 * The end of the river: loads the next page as it nears the screen, with
 * skeletons while it loads and an inline error if it fails. Its own leaf,
 * so scrolling never re-renders the list.
 */
function RiverEnd({ filter }: { filter: RiverFilter }) {
  const { error, hasNextPage, isFetchingNextPage, fetchNextPage } = useRiverPostIds(filter);
  const nearEnd = useNearEnd();

  useEffect(() => {
    if (nearEnd.visible && hasNextPage && !isFetchingNextPage && !error) fetchNextPage();
  }, [nearEnd.visible, hasNextPage, isFetchingNextPage, error, fetchNextPage]);

  return (
    <>
      {isFetchingNextPage && <RiverSkeleton label="Loading more posts" />}
      {error && !isFetchingNextPage && <RiverError error={error} onRetry={() => fetchNextPage()} />}
      <div ref={nearEnd.ref} aria-hidden />
    </>
  );
}

/** The nearest ancestor that scrolls: the shell's content panel. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/** Whether the end of the list is within a screen of coming into view. */
function useNearEnd() {
  const [visible, setVisible] = useState(false);
  // A callback ref, so the observer follows the sentinel if it remounts.
  const ref = (el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries.some((e) => e.isIntersecting)),
      { root: scrollParent(el), rootMargin: "0px 0px 100% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setVisible(false);
    };
  };
  return { ref, visible };
}
