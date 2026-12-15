import { FeedTitle } from "@/components/feed/feed-title";
import { River } from "@/components/river/river";

/** One feed's view: its posts only. */
export default async function FeedPage({ params }: { params: Promise<{ feedId: string }> }) {
  const { feedId } = await params;
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 dir="auto" className="sr-only">
        <FeedTitle feedId={feedId} />
      </h1>
      <River filter={{ feedId }} />
    </>
  );
}
