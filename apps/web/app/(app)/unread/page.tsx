import type { Metadata } from "next";
import { River } from "@/components/river/river";

export const metadata: Metadata = { title: "Unread · BlogRSS" };

/** The Unread view: every post the reader hasn't read yet. */
export default function UnreadPage() {
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 className="sr-only">Unread posts</h1>
      <River filter={{ unread: true }} emptyText="No unread posts." />
    </>
  );
}
