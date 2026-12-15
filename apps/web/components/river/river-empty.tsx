"use client";

import { openAddBlog } from "@/components/add-blog/store";
import { FeedDot } from "@/components/feed/feed-dot";
import { Button } from "@/components/kit/button";
import { useSubscriptions } from "@/lib/queries/subscriptions";

/** A river with no posts. Before the first blog, it teaches how to add one. */
export function RiverEmpty({ text }: { text: string }) {
  const firstRun = useSubscriptions((subs) => subs.length === 0);
  if (!firstRun) return <p className="text-text-3 px-4 py-6 md:px-6">{text}</p>;
  return (
    <div className="mx-auto flex max-w-100 flex-col items-center px-4 pt-24 pb-6 text-center">
      <RiverSketch />
      <h2 className="text-text-1 mt-6 text-lg font-medium">Follow your first blog</h2>
      <p className="text-text-3 mt-1 text-sm text-balance">
        Enter a blog's website or feed address. Its posts show up here, newest first.
      </p>
      <Button className="mt-4" onClick={(event) => openAddBlog(event.currentTarget)}>
        Add blog
      </Button>
    </div>
  );
}

/** Three blogs' posts in one list: what the river will look like. */
function RiverSketch() {
  return (
    <div aria-hidden className="flex w-48 flex-col gap-3">
      <SketchRow color="blue" width="w-full" />
      <SketchRow color="amber" width="w-3/4" />
      <SketchRow color="green" width="w-5/6" />
    </div>
  );
}

function SketchRow({ color, width }: { color: string; width: string }) {
  return (
    <div className="flex items-center gap-2">
      <FeedDot color={color} />
      <div className="flex-1">
        <div className={`bg-bg-active h-2 rounded-xs ${width}`} />
      </div>
    </div>
  );
}
