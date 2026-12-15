import type { Metadata } from "next";
import { River } from "@/components/river/river";

export const metadata: Metadata = { title: "Saved · BlogRSS" };

/**
 * The Saved view: the reader's reading list. It keeps posts from blogs
 * they've since unfollowed (the API still serves those).
 */
export default function SavedPage() {
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 className="sr-only">Saved posts</h1>
      <River filter={{ saved: true }} emptyText="No saved posts." />
    </>
  );
}
