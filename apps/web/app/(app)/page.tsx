import type { Metadata } from "next";
import { River } from "@/components/river/river";

export const metadata: Metadata = { title: "All · BlogRSS" };

/** The All view: every post from every blog the reader follows. */
export default function AllPage() {
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 className="sr-only">All posts</h1>
      <River filter={{}} />
    </>
  );
}
