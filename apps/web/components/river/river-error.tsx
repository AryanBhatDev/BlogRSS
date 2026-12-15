import { Button } from "@/components/kit/button";
import { errorMessage } from "@/lib/api/error-message";

/** Loading failed: say so where the posts would be, with a way to try again. */
export function RiverError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
      <p className="min-w-0">
        <span className="text-text-1 font-medium">Couldn't load posts.</span>{" "}
        <span className="text-text-3">{errorMessage(error)}</span>
      </p>
      <Button variant="secondary" onClick={onRetry} className="shrink-0">
        Try again
      </Button>
    </div>
  );
}
