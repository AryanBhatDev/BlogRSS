"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button } from "@/components/kit/button";

/**
 * A page that couldn't be rendered because the API failed or couldn't be
 * reached (story 77). Production hides the server's reason, so the message
 * is the likely one. Try again renders the page afresh from the server.
 */
export function PageError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-100 flex-col items-center px-4 pt-24 pb-6 text-center"
    >
      <h1 className="text-text-1 text-lg font-medium">Couldn't load this page</h1>
      <p className="text-text-3 mt-1 text-sm text-balance">
        Couldn't reach BlogRSS. Check your connection and try again.
      </p>
      <Button
        className="mt-4"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </Button>
    </div>
  );
}
