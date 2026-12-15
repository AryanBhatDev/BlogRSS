"use client";

import { AnimatePresence } from "motion/react";
import { useRef } from "react";
import { useFetchingPoll, useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { SubscriptionRow } from "./subscription-row";
import "./subscriptions.css";

/**
 * Every subscription, one row each. Selects only the ids, so it re-renders
 * when a blog is added or removed, never when a title or colour changes.
 */
export function SubscriptionManager() {
  useRenderCount("SubscriptionManager");
  const ids = useSubscriptions((subs) => subs.map((s) => s.id)) ?? [];
  useFetchingPoll();
  // Takes the focus when the row that had it is unsubscribed.
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      <ul aria-label="Subscriptions">
        {/* Rows never animate in on page load, only out when unsubscribed (4.6). */}
        <AnimatePresence initial={false}>
          {ids.map((id) => (
            <SubscriptionRow key={id} id={id} onRemoved={() => ref.current?.focus()} />
          ))}
        </AnimatePresence>
      </ul>
      {ids.length === 0 && (
        <p className="text-text-3 px-4 py-6 text-sm md:px-6">You don't follow any blogs.</p>
      )}
    </div>
  );
}
