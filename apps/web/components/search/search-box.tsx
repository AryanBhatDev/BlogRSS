"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PaletteHint } from "@/components/palette/palette-hint";
import { useCurrentPath } from "@/components/shell/current-path";
import { useRenderCount } from "@/lib/render-probe";
import { searchHref } from "@/lib/views";
import { SearchIcon } from "./search-icon";
import { useScopeName, useSearchScope } from "./use-search-scope";
import "@/components/kit/field.css";
import "./search.css";

/**
 * Searches the feed or folder on screen, or every blog from anywhere else;
 * its placeholder says which. The URL owns the query, so the box follows
 * Back, a reload and links to a search. Used in the sidebar and, where that
 * is hidden, at the top of the search page.
 */
export function SearchBox({ onPage = false }: { onPage?: boolean }) {
  useRenderCount(onPage ? "RiverSearchBox" : "SearchBox");
  const router = useRouter();
  const scope = useSearchScope();
  const label = `Search ${useScopeName(scope) ?? "posts"}`;
  const query = useCurrentPath((path, search) =>
    path === "/search" ? (new URLSearchParams(search).get("q") ?? "") : "",
  );
  const [shown, setShown] = useState(query);
  const [text, setText] = useState(query);
  if (shown !== query) {
    setShown(query);
    // Leaving a search clears the box, but not words typed since.
    if (query || text === shown) setText(query);
  }

  // The reader came to the search page to type, unless it already has results.
  const input = useRef<HTMLInputElement>(null);
  const focusOnArrival = useRef(onPage && query === "");
  useEffect(() => {
    if (focusOnArrival.current) input.current?.focus();
  }, []);

  return (
    <search>
      {/* A real GET form, so it also works before the page's scripts load. */}
      <form
        action="/search"
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          const q = text.trim();
          if (!q) return;
          setText(q);
          router.push(searchHref(q, scope));
          // Puts the phone's keyboard away, off the results.
          if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
        }}
      >
        <SearchIcon className="text-text-3 pointer-events-none absolute inset-y-0 left-2.5 my-auto" />
        <input
          ref={input}
          type="search"
          name="q"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={label}
          placeholder={label}
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          dir="auto"
          className={`kit-input search-input bg-bg-2 text-md text-text-1 placeholder:text-text-3 w-full truncate rounded-md border pr-2 pl-8 ${onPage ? "h-row" : "h-control"}`}
        />
        {!onPage && <PaletteHint />}
        {scope.feedId && <input type="hidden" name="feedId" value={scope.feedId} />}
        {scope.folderId && <input type="hidden" name="folderId" value={scope.folderId} />}
      </form>
    </search>
  );
}
