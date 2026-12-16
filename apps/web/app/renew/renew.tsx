"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/kit/button";
import { api } from "@/lib/api/browser";
import { errorMessage } from "@/lib/api/error-message";
import { returnPath } from "@/lib/api/return-path";

/**
 * The access cookie has expired but the refresh token may still be good:
 * renew in the browser (only it can send the refresh cookie) and go back to
 * the page, or on to login if the session is over. If the API can't be
 * reached, or fails, say so and offer to try again: the session may be fine.
 */
export function Renew() {
  const [error, setError] = useState<unknown>(null);

  useEffect(() => renewAndLeave(setError), []);

  if (!error) {
    return <h1 className="renew-message text-md text-text-3">Signing you back in</h1>;
  }
  return (
    <div role="alert" className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-md text-text-1 font-medium">Couldn't sign you back in</h1>
      <p className="text-text-3">{errorMessage(error)}</p>
      <Button
        variant="secondary"
        onClick={() => {
          setError(null);
          renewAndLeave(setError);
        }}
      >
        Try again
      </Button>
    </div>
  );
}

function renewAndLeave(onError: (error: unknown) => void) {
  const next = returnPath(new URLSearchParams(window.location.search).get("next"));
  api.renew().then((renewed) => {
    window.location.replace(renewed ? next : `/login?next=${encodeURIComponent(next)}`);
  }, onError);
}
