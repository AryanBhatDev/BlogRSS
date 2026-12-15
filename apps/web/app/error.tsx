"use client";

import { PageError } from "@/components/errors/page-error";

/** The shell itself couldn't load (it needs the API): the error fills the page. */
export default function RootPageError({ reset }: { reset: () => void }) {
  return (
    <main className="min-h-dvh">
      <title>Couldn't load · BlogRSS</title>
      <PageError reset={reset} />
    </main>
  );
}
