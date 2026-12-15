"use client";

import { useEffect, useState } from "react";
import { type RiverFilter, useRiverPostIds } from "@/lib/queries/posts";
import { useRenderCount } from "@/lib/render-probe";
import { RiverError } from "./river-error";
import { RiverRow } from "./river-row";
import { RiverSkeleton } from "./river-skeleton";

/**
 * A river of posts, newest first, loading the next page as the reader nears
 * the end. It renders the list of ids only; each row reads its own post.
 */
export function River({ filter }: { filter: RiverFilter }) {
  useRenderCount("River");
  const {
    data: ids,
    error,
    isPending,
    isFetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useRiverPostIds(filter);
  const nearEnd = useNearEnd();

  useEffect(() => {
    if (nearEnd.visible && hasNextPage && !isFetchingNextPage && !error) fetchNextPage();
  }, [nearEnd.visible, hasNextPage, isFetchingNextPage, error, fetchNextPage]);

  const sentinel = <div ref={nearEnd.ref} aria-hidden />;

  if (!ids) {
    return (
      <>
        {isPending || isFetching ? (
          <RiverSkeleton label="Loading posts" />
        ) : (
          <RiverError error={error ?? new Error("")} onRetry={() => refetch()} />
        )}
        {sentinel}
      </>
    );
  }

  return (
    <>
      {ids.length === 0 ? (
        <p className="text-text-3 px-4 py-6 md:px-6">No posts here yet.</p>
      ) : (
        <ul aria-label="Posts">
          {ids.map((id) => (
            <RiverRow key={id} filter={filter} id={id} />
          ))}
        </ul>
      )}
      {isFetchingNextPage && <RiverSkeleton label="Loading more posts" />}
      {error && !isFetchingNextPage && <RiverError error={error} onRetry={() => fetchNextPage()} />}
      {sentinel}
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
