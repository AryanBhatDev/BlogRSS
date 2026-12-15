"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Kbd } from "@/components/kit/kbd";
import { useNeighbours } from "@/lib/queries/river-place";
import { useRenderCount } from "@/lib/render-probe";
import { useShortcutName, useShortcuts } from "@/lib/shortcuts";
import "./reading-tools.css";
import { postHref } from "@/lib/views";

/**
 * The posts before and after this one in the river it was opened from, at
 * the end of the article. K and J open them from anywhere in the post.
 */
export function PostNav({ id }: { id: string }) {
  useRenderCount("PostNav");
  const { previous, next } = useNeighbours(id);
  const router = useRouter();
  const [opening, startOpening] = useTransition();
  const open = (post: { id: string } | null) => {
    // One at a time: a second press would open the same post again.
    if (post && !opening) startOpening(() => router.push(postHref(post.id)));
  };
  const previousKey = useShortcutName("k");
  const nextKey = useShortcutName("j");
  useShortcuts({ k: () => open(previous), j: () => open(next) });

  if (!previous && !next) return null;
  return (
    <nav
      aria-label="Nearby posts"
      className="border-line-1 mt-12 grid grid-cols-2 gap-4 border-t pt-4 text-sm"
    >
      {previous && (
        <Link
          href={postHref(previous.id)}
          aria-keyshortcuts={previousKey}
          className="post-nav-link"
        >
          <span className="text-text-3 flex items-center gap-1.5">
            <Kbd>K</Kbd>
            <span>
              Previous<span className="sr-only"> post:</span>
            </span>
          </span>
          <span dir="auto" className="text-text-1 line-clamp-2 font-medium">
            {previous.title}
          </span>
        </Link>
      )}
      {next && (
        <Link
          href={postHref(next.id)}
          aria-keyshortcuts={nextKey}
          className="post-nav-link col-start-2 items-end text-end"
        >
          <span className="text-text-3 flex items-center gap-1.5">
            <span>
              Next<span className="sr-only"> post:</span>
            </span>
            <Kbd>J</Kbd>
          </span>
          <span dir="auto" className="text-text-1 line-clamp-2 font-medium">
            {next.title}
          </span>
        </Link>
      )}
    </nav>
  );
}
