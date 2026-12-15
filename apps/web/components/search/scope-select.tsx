"use client";

import { useRouter } from "next/navigation";
import { useFolders } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { type SearchScope, scopeOf, searchHref } from "@/lib/views";
import { useScopeName } from "./use-search-scope";
import "@/components/kit/field.css";

/** Narrows a search to a folder or a blog, or widens it again, keeping the query. */
export function ScopeSelect({ query, scope }: { query: string; scope: SearchScope }) {
  const router = useRouter();
  const folders = useFolders((all) =>
    all.map((f) => ({ value: `folderId=${f.id}`, name: f.name })),
  );
  const blogs = useSubscriptions((all) =>
    all.map((s) => ({ value: `feedId=${s.feed.id}`, name: s.title })),
  );
  const name = useScopeName(scope);
  const value = scope.feedId
    ? `feedId=${scope.feedId}`
    : scope.folderId
      ? `folderId=${scope.folderId}`
      : "";
  const gone =
    value !== "" && ![...(folders ?? []), ...(blogs ?? [])].some((o) => o.value === value);

  return (
    <label className="text-text-3 flex min-w-0 items-center gap-2 text-sm">
      <span className="shrink-0">Search in</span>
      <span className="relative min-w-0">
        <select
          value={value}
          onChange={(event) => {
            const params = new URLSearchParams(event.target.value);
            // Replaces the URL: arrow keys can step through many choices.
            router.replace(
              searchHref(query, scopeOf(params.get("feedId"), params.get("folderId"))),
            );
          }}
          className="kit-input max-md:h-row h-control bg-bg-2 text-md text-text-1 w-full max-w-64 cursor-pointer appearance-none truncate rounded-md border pr-8 pl-3"
        >
          <option value="">All blogs</option>
          {gone && <option value={value}>{name}</option>}
          {folders && folders.length > 0 && (
            <optgroup label="Folders">
              {folders.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          )}
          {blogs && blogs.length > 0 && (
            <optgroup label="Blogs">
              {blogs.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="pointer-events-none absolute inset-y-0 right-2 my-auto size-4"
          fill="none"
        >
          <path
            d="M4.5 6.5 8 10l3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </label>
  );
}
