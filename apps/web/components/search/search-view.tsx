"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { River } from "@/components/river/river";
import { postsQuery, type RiverFilter } from "@/lib/queries/posts";
import { type SearchScope, searchHref } from "@/lib/views";
import { ScopeSelect } from "./scope-select";
import { SearchBox } from "./search-box";
import { useScopeName } from "./use-search-scope";

/** The search page: what the search covers, then its results as a river. */
export function SearchView({ query, scope }: { query: string; scope: SearchScope }) {
  const filter = { ...scope, q: query };
  return (
    <>
      <h1 className="sr-only">{query ? `Search results for ${query}` : "Search"}</h1>
      <div className="border-line-1 flex flex-col gap-3 border-b px-4 py-3 md:px-6">
        <div className="search-page-box md:hidden">
          <SearchBox onPage />
        </div>
        <ScopeSelect query={query} scope={scope} />
      </div>
      {query ? (
        <>
          <ResultStatus filter={filter} query={query} />
          <River filter={filter} empty={<NoMatches query={query} scope={scope} />} />
        </>
      ) : (
        <Teaching title="Search your posts">
          <SearchTips />
        </Teaching>
      )}
    </>
  );
}

/** Tells screen readers how a search went; on screen the river shows it. */
function ResultStatus({ filter, query }: { filter: RiverFilter; query: string }) {
  // The first page only, so scrolling on doesn't announce it again.
  const found = useInfiniteQuery({
    ...postsQuery(filter),
    select: (data) => {
      const first = data.pages[0];
      return first && { count: first.items.length, more: first.nextCursor !== null };
    },
  }).data;
  return (
    <p role="status" className="sr-only">
      {found &&
        (found.count === 0
          ? `No posts match ${query}`
          : found.more
            ? `More than ${found.count} posts found`
            : `${found.count} ${found.count === 1 ? "post" : "posts"} found`)}
    </p>
  );
}

function NoMatches({ query, scope }: { query: string; scope: SearchScope }) {
  const name = useScopeName(scope);
  return (
    <Teaching title={`No posts ${name ? `in ${name} ` : ""}match ${query}`}>
      <SearchTips />
      {name && (
        <Link
          href={searchHref(query, {})}
          className="kit-button mt-4"
          data-variant="primary"
          data-state="idle"
        >
          <span className="kit-button-label">Search all blogs</span>
        </Link>
      )}
    </Teaching>
  );
}

function SearchTips() {
  return (
    <p className="text-text-3 mt-1 text-sm text-balance">
      Put an exact phrase in "quotes", or a minus before a word to leave it out: "slow web" -ads
    </p>
  );
}

/** An empty state (DESIGN-DIRECTIONS.md 4.8): a sketch of a river with no lit dots. */
function Teaching({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-100 flex-col items-center px-4 pt-24 pb-6 text-center">
      <div aria-hidden className="flex w-48 flex-col gap-3">
        {["w-full", "w-3/4", "w-5/6"].map((width) => (
          <div key={width} className="flex items-center gap-2">
            <span className="border-edge size-2 shrink-0 rounded-full border" />
            <div className="flex-1">
              <div className={`bg-bg-active h-2 rounded-xs ${width}`} />
            </div>
          </div>
        ))}
      </div>
      <h2 dir="auto" className="text-text-1 mt-6 max-w-full text-lg font-medium wrap-anywhere">
        {title}
      </h2>
      {children}
    </div>
  );
}
