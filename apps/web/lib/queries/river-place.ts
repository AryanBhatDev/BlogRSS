"use client";

import type { PostPage } from "@repo/api-types";
import { type InfiniteData, useInfiniteQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { neighbours } from "@/lib/reading/neighbours";
import { usePost } from "./post";
import { postsQuery, type RiverFilter } from "./posts";

/**
 * The river the reader last looked at, so the reading view knows which post
 * is next. Kept for the tab's session, so a reload keeps its place; a post
 * opened by its address goes through All.
 */
const useLastRiver = create(
  persist((): { filter: RiverFilter } => ({ filter: {} }), {
    name: "blogrss-last-river",
    storage: createJSONStorage(() => sessionStorage),
  }),
);

/** Call from a river: posts opened from now on have their neighbours in it. */
export function useRememberRiver(filter: RiverFilter) {
  useEffect(() => {
    useLastRiver.setState({ filter });
  }, [filter]);
}

const MAX_PAGES = 10;

/** The posts before and after this one in the river it was opened from. */
export function useNeighbours(id: string) {
  const filter = useLastRiver((s) => s.filter);
  const here = usePost(id, (p) => ({ id: p.id, sortAt: p.sortAt }));
  const river = useInfiniteQuery({
    ...postsQuery(filter),
    // Read the river as it was left, and only fetch one that isn't there: a
    // refetch would drop posts as they're read in Unread, and lose the place.
    enabled: (query) => !!here && query.state.data === undefined,
    select: (data: InfiniteData<PostPage, string | null>) => {
      if (!here) return null;
      const posts = data.pages.flatMap((page) => page.items);
      const hasMore = data.pages.length < MAX_PAGES && data.pages.at(-1)?.nextCursor != null;
      const { previous, next, needsMore } = neighbours(posts, here, hasMore);
      return { previous: label(previous), next: label(next), needsMore };
    },
  });

  const { data, isFetching, isError, fetchNextPage } = river;
  const load = !!data?.needsMore && !isFetching && !isError;
  useEffect(() => {
    if (load) void fetchNextPage();
  }, [load, fetchNextPage]);

  return { previous: data?.previous ?? null, next: data?.next ?? null };
}

/** A post without a title goes by its summary, as in the river. */
function label(post: { id: string; title: string; summary: string } | null) {
  return post && { id: post.id, title: post.title || post.summary || "Untitled post" };
}
