import type { Metadata } from "next";
import { SubscriptionManager } from "@/components/subscriptions/subscription-manager";

export const metadata: Metadata = { title: "Subscriptions · BlogRSS" };

/** Subscription settings: rename, recolour, check on and unsubscribe from each blog. */
export default function SubscriptionsPage() {
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 className="sr-only">Subscriptions</h1>
      <SubscriptionManager />
    </>
  );
}
