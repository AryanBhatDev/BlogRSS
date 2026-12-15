import Link from "next/link";

/** A post that was removed, or that this reader can't see. */
export default function PostNotFound() {
  return (
    <div className="mx-auto flex max-w-100 flex-col items-center px-4 pt-24 pb-6 text-center">
      <title>Post not found · BlogRSS</title>
      <MissingRow />
      <h1 className="text-text-1 mt-6 text-lg font-medium">This post isn't available</h1>
      <p className="text-text-3 mt-1 text-sm text-balance">
        It was removed, or it's from a blog you don't follow.
      </p>
      <Link
        href="/"
        className="kit-button mt-4"
        data-variant="primary"
        data-size="md"
        data-state="idle"
      >
        <span className="kit-button-label">Go to all posts</span>
      </Link>
    </div>
  );
}

/** A river with a gap where the post would be. */
function MissingRow() {
  return (
    <div aria-hidden className="flex w-48 flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="bg-text-4 mx-1 size-2 rounded-full" />
        <span className="bg-bg-active h-2 flex-1 rounded-xs" />
      </div>
      <div className="flex items-center gap-2">
        <span className="border-text-4 mx-1 size-2 rounded-full border" />
        <span className="border-line-2 flex-1 border-t border-dashed" />
      </div>
      <div className="flex items-center gap-2">
        <span className="bg-text-4 mx-1 size-2 rounded-full" />
        <span className="bg-bg-active h-2 flex-1 rounded-xs" />
      </div>
    </div>
  );
}
