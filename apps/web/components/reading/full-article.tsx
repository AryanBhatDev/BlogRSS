"use client";

import { Button } from "@/components/kit/button";
import { ApiError } from "@/lib/api/client";
import { useLoadFullArticle, usePost } from "@/lib/queries/post";
import { looksLikeExcerpt } from "@/lib/reading/excerpt";
import { announce } from "./announcer";

/**
 * Where an excerpt runs out: fetches the whole article from the post's page
 * and puts it in the excerpt's place, or says why it can't.
 */
export function FullArticle({ id, bodyId }: { id: string; bodyId: string }) {
  const offered = usePost(
    id,
    (p) => p.fullContent === null && p.url !== null && looksLikeExcerpt(p.content),
  );
  const load = useLoadFullArticle(id);
  if (!offered) return null;

  const onClick = () => {
    load.mutate(undefined, {
      onSuccess: () => {
        announce("Full article loaded");
        // The button goes away: keep keyboard readers where the article is.
        document.getElementById(bodyId)?.focus({ preventScroll: true });
      },
    });
  };

  return (
    <div className="mt-6 text-sm">
      <Button variant="secondary" state={load.isPending ? "pending" : "idle"} onClick={onClick}>
        Load full article
      </Button>
      {load.error && (
        <p role="alert" className="text-danger-ink mt-2">
          {explain(load.error)}
        </p>
      )}
    </div>
  );
}

function explain(error: Error) {
  const failed = "Couldn't load the full article";
  if (!(error instanceof ApiError)) return `${failed}. Check your connection and try again.`;
  // The page was read, but there's no article in it.
  if (error.status === 422) return `${error.message}. Open the original to read it.`;
  // The API gives every 5xx one generic sentence; a 502 is the post's site.
  if (error.status === 502) {
    return `${failed}: its page can't be reached from here. Try opening the original.`;
  }
  return `${failed}. ${error.message}`;
}
