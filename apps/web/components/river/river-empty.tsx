"use client";

import { FirstBlog } from "@/components/add-blog/first-blog";
import { useSubscriptions } from "@/lib/queries/subscriptions";

/** A river with no posts. Before the first blog, it teaches how to add one. */
export function RiverEmpty({ text }: { text: string }) {
  const firstRun = useSubscriptions((subs) => subs.length === 0);
  if (!firstRun) return <p className="text-text-3 px-4 py-6 md:px-6">{text}</p>;
  return <FirstBlog />;
}
