"use client";

import Link from "next/link";
import { useCurrentPath } from "@/components/shell/current-path";
import { useRenderCount } from "@/lib/render-probe";
import { searchHref } from "@/lib/views";
import { SearchIcon } from "./search-icon";
import { useSearchScope } from "./use-search-scope";

/**
 * Opens the search page from a phone's header, where the sidebar and its box
 * are hidden. Not shown on that page, which has a box of its own.
 */
export function SearchLink() {
  useRenderCount("SearchLink");
  const scope = useSearchScope();
  const searching = useCurrentPath((path) => path === "/search");
  if (searching) return null;
  return (
    <Link
      href={searchHref("", scope)}
      aria-label="Search"
      className="kit-button shrink-0 md:hidden"
      data-variant="secondary"
      data-state="idle"
    >
      <SearchIcon />
    </Link>
  );
}
