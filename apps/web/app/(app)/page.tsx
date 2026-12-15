import type { Metadata } from "next";

export const metadata: Metadata = { title: "All · BlogRSS" };

// The All view. The river replaces this placeholder (ticket #15).
export default function AllPage() {
  return (
    <div className="max-w-text px-6 py-8">
      <h1 className="text-title text-text-1 font-semibold">All</h1>
      <p className="text-text-3 mt-1">Posts from every blog you follow will appear here.</p>
    </div>
  );
}
