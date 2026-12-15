"use client";

import { AnimatePresence } from "motion/react";
import { useSubscriptions } from "@/lib/queries/subscriptions";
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
  return (
    <ul aria-label="Subscriptions">
      {/* Rows never animate in on page load, only out when unsubscribed (4.6). */}
      <AnimatePresence initial={false}>
        {ids.map((id) => (
          <SubscriptionRow key={id} id={id} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
