"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { useArrivalMotion } from "@/components/river/arrival-motion";
import { NewPostsPill } from "@/components/river/new-posts-pill";
import { RiverRowView } from "@/components/river/river-row-view";
import { AllIcon, SavedIcon, UnreadIcon } from "@/components/shell/view-icons";
import {
  DEMO_FEEDS,
  DEMO_STEPS,
  demoFeed,
  demoView,
  FINISHED_STEP,
} from "@/lib/landing/hero-script";
import { setLoopsPaused, useLoopPlaying, useLoopsPaused, useRestingStepper } from "./use-loop";

const DURATIONS = DEMO_STEPS.map((s) => s.ms);
const ARRIVED = DEMO_STEPS.findIndex((s) => s.name === "arrived");

/**
 * The hero's product frame: the real river row, pill and arrival motion,
 * fed a scripted loop of fixture posts (lib/landing/hero-script.ts). The
 * server renders the finished state, which is also all that reduced motion
 * shows. Pauses off screen, in a hidden tab and under the pointer. Its
 * button is the page's "Pause animations": it stops every loop on the page
 * (bento, explainer, reading split) and is kept for the visit.
 */
export function HeroDemo() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const paused = useLoopsPaused();
  const { playing, reduced, still } = useLoopPlaying(frameRef, { hovered });
  // Starts on the finished state the server rendered; the loop fades from there.
  const step = useRestingStepper(DURATIONS, playing, still, FINISHED_STEP);
  const view = demoView(step);
  const { listRef, prepare } = useArrivalMotion(view.ids);

  // The rows move only as the pill is chosen, as in the app.
  useEffect(() => {
    if (step === ARRIVED - 1 && listRef.current && !still) {
      const list = listRef.current;
      const timer = window.setTimeout(() => prepare(list), (DURATIONS[step] ?? 0) - 16);
      return () => window.clearTimeout(timer);
    }
  }, [step, still, listRef, prepare]);

  return (
    <div className="lp-demo-wrap">
      <div
        ref={frameRef}
        className="lp-frame lp-demo"
        data-step={view.name}
        role="img"
        aria-label="BlogRSS: the river of posts from every blog you follow, each beside its blog's colour. Three new posts wait in a pill, then join the top of the list."
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <div inert className="lp-demo-app">
          <aside className="lp-demo-sidebar">
            <p className="text-md text-text-1 flex h-12 items-center px-2 font-semibold">BlogRSS</p>
            <div className="px-2">
              <DemoNav icon={<AllIcon />} label="All" current />
              <DemoNav icon={<UnreadIcon />} label="Unread" count={view.total} />
              <DemoNav icon={<SavedIcon />} label="Saved" />
              <p className="text-text-3 mt-5 mb-1 px-2 text-xs font-medium">Subscriptions</p>
              {DEMO_FEEDS.map((feed) => (
                <DemoNav
                  key={feed.id}
                  icon={<FeedDot color={feed.color} />}
                  label={feed.title}
                  count={view.counts[feed.id]}
                />
              ))}
            </div>
          </aside>
          <div className="lp-demo-panel">
            <div className="lp-demo-header">
              <span className="lp-demo-menu" aria-hidden>
                <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                  <path
                    d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </span>
              <span className="text-text-1 text-sm font-medium">All</span>
            </div>
            <div className="lp-demo-river">
              {view.pill && (
                <NewPostsPill colors={view.pill.colors} label={view.pill.label} tabIndex={-1} />
              )}
              <ul ref={listRef} className="flex flex-col">
                {view.rows.map((row) => {
                  const feed = demoFeed(row.feedId);
                  return (
                    <RiverRowView
                      key={row.id}
                      post={{
                        id: row.id,
                        title: row.title,
                        summary: row.summary,
                        author: row.author,
                        readAt: row.readAt,
                        savedAt: null,
                        publishedAt: null,
                        sortAt: "2026-12-01T09:00:00Z",
                        imageUrl: "",
                      }}
                      feed={feed}
                      time={row.time}
                    />
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
      {!reduced && (
        <button type="button" className="lp-demo-pause" onClick={() => setLoopsPaused(!paused)}>
          {paused ? <PlayGlyph /> : <PauseGlyph />}
          {/* Both labels hold the width, so the button doesn't resize under the finger. */}
          <span className="lp-demo-pause-label">
            <span data-off={!paused || undefined}>Play animations</span>
            <span data-off={paused || undefined}>Pause animations</span>
          </span>
        </button>
      )}
    </div>
  );
}

function DemoNav({
  icon,
  label,
  count,
  current = false,
}: {
  icon: React.ReactNode;
  label: string;
  count?: number;
  current?: boolean;
}) {
  return (
    <span
      className="h-nav-row text-text-2 data-current:bg-bg-active data-current:text-text-1 mt-0.5 flex min-w-0 items-center gap-2 rounded-sm px-2 data-current:font-medium"
      data-current={current || undefined}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count ? <span className="text-text-3 shrink-0 text-xs tabular-nums">{count}</span> : null}
    </span>
  );
}

function PauseGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="size-4"
      style={{ fill: "currentColor" } as CSSProperties}
    >
      <rect x="4" y="3" width="3" height="10" rx="1" />
      <rect x="9" y="3" width="3" height="10" rx="1" />
    </svg>
  );
}

function PlayGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="size-4"
      style={{ fill: "currentColor" } as CSSProperties}
    >
      <path d="M5 3.2v9.6a.7.7 0 0 0 1.06.6l7.6-4.8a.7.7 0 0 0 0-1.2l-7.6-4.8A.7.7 0 0 0 5 3.2Z" />
    </svg>
  );
}
