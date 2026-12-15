"use client";

import Link from "next/link";
import { useCurrentPath } from "@/components/shell/current-path";
import { RailTooltip } from "@/components/shell/rail";
import { useRenderCount } from "@/lib/render-probe";
import { searchHref } from "@/lib/views";
import { SearchIcon } from "./search-icon";
import { useSearchScope } from "./use-search-scope";

/**
 * Opens the search page where the sidebar's box is hidden: from a phone's
 * header, or from the collapsed sidebar (`inRail`). The header's isn't shown
 * on that page, which has a box of its own; the rail's marks where you are.
 */
export function SearchLink({ inRail = false }: { inRail?: boolean }) {
  useRenderCount("SearchLink");
  const scope = useSearchScope();
  const searching = useCurrentPath((path) => path === "/search");
  if (inRail) {
    return (
      <RailTooltip label="Search">
        <Link
          href={searchHref("", scope)}
          aria-label="Search"
          aria-current={searching ? "page" : undefined}
          className="rail-only nav-row h-nav-row text-text-3 aria-[current=page]:bg-bg-active aria-[current=page]:text-text-1 items-center rounded-sm px-2"
        >
          <SearchIcon />
        </Link>
      </RailTooltip>
    );
  }
  if (searching) return null;
  return (
    <Link
      href={searchHref("", scope)}
      aria-label="Search"
      className="icon-button touch-target size-control text-text-3 grid place-items-center rounded-md md:hidden"
    >
      <SearchIcon />
    </Link>
  );
}
