import { FeedTitle } from "@/components/feed/feed-title";

// One feed's view. Its river comes with ticket #6.
export default async function FeedPage({ params }: { params: Promise<{ feedId: string }> }) {
  const { feedId } = await params;
  return (
    <div className="max-w-text px-6 py-8">
      <h1 dir="auto" className="text-title text-text-1 font-semibold break-words">
        <FeedTitle feedId={feedId} />
      </h1>
      <p className="text-text-3 mt-1">This blog's posts will appear here.</p>
    </div>
  );
}
