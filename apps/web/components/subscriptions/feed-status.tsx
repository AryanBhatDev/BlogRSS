"use client";

import { useSyncExternalStore } from "react";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { fullDateTime, relativeTime } from "@/lib/time/relative-time";

const never = () => () => {};

/**
 * When the feed last updated, or "Fetching…" before the first fetch. For a
 * failing feed: when and why its latest fetch failed, and when it last worked.
 */
export function FeedStatus({ id }: { id: string }) {
  useRenderCount(`FeedStatus:${id}`);
  const feed = useSubscriptions((subs) => {
    const feed = subs.find((s) => s.id === id)?.feed;
    return feed && { at: feed.lastFetchedAt, worked: feed.lastSucceededAt, error: feed.lastError };
  });
  if (!feed) return null;
  if (feed.error) {
    return (
      <p className="text-danger-ink text-xs break-words">
        Last update failed {feed.at && <When iso={feed.at} />}: {feed.error}
        {feed.worked && (
          <>
            . Last worked <When iso={feed.worked} />
          </>
        )}
      </p>
    );
  }
  return (
    <p className="text-text-3 text-xs">
      {feed.at ? (
        <>
          Updated <When iso={feed.at} />
        </>
      ) : (
        "Fetching…"
      )}
    </p>
  );
}

/** "just now", "5m ago" or "Dec 1". */
function When({ iso }: { iso: string }) {
  // The server doesn't know the reader's time zone: mount the element again
  // once hydrated, so the date and the full time are the reader's own.
  const hydrated = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const short = relativeTime(iso);
  const text = short === "now" ? "just now" : /^\d+[mhd]$/.test(short) ? `${short} ago` : short;
  return (
    <time
      key={String(hydrated)}
      dateTime={iso}
      title={hydrated ? fullDateTime(iso) : undefined}
      suppressHydrationWarning
    >
      {text}
    </time>
  );
}
