"use client";

import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { SubscriptionLink } from "./subscription-link";

/**
 * The sidebar's subscriptions. Selects only their ids, so it re-renders when
 * one is added or removed, never when a title or a count changes.
 */
export function SubscriptionList() {
  useRenderCount("SubscriptionList");
  const ids = useSubscriptions((subs) => subs.map((s) => s.id)) ?? [];
  if (ids.length === 0) return null;
  return (
    <section aria-labelledby="sidebar-subscriptions" className="mt-4 flex flex-col gap-0.5">
      <h2 id="sidebar-subscriptions" className="text-text-3 px-2 pb-1 text-xs font-medium">
        Subscriptions
      </h2>
      <ul className="flex flex-col gap-0.5">
        {ids.map((id) => (
          <li key={id}>
            <SubscriptionLink id={id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
