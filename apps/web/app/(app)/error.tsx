"use client";

import { PageError } from "@/components/errors/page-error";

/** A page inside the shell failed: the sidebar and header stay. */
export default function AppPageError({ reset }: { reset: () => void }) {
  return <PageError reset={reset} />;
}
