"use client";

import type { OPMLImportResult } from "@repo/api-types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, type ButtonState } from "@/components/kit/button";
import { errorMessage } from "@/lib/api/error-message";
import { duration } from "@/lib/design/motion";
import { useExportOpml, useImportOpml } from "@/lib/queries/opml";
import { useFetchingPoll } from "@/lib/queries/subscriptions";

/** Brings blogs in from another reader, or takes them to one, as an OPML file. */
export function Opml() {
  // Imported blogs fill in the sidebar as BlogRSS reads each one.
  useFetchingPoll();
  return (
    <div className="flex flex-col gap-4">
      <Import />
      <Export />
    </div>
  );
}

function Import() {
  const input = useRef<HTMLInputElement>(null);
  const { mutate, data, error, isPending, isSuccess } = useImportOpml();
  return (
    <Row
      label="Import blogs"
      error={error}
      note={
        <>
          {!error && !data && "From another reader's OPML file"}
          {/* Always mounted, so the result is announced when it arrives. */}
          <span role="status">{data && report(data)}</span>
        </>
      }
    >
      <input
        ref={input}
        type="file"
        hidden
        // The types are for phones, which don't all know the extensions.
        accept=".opml,.xml,text/x-opml,text/xml,application/xml"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) mutate(file);
          // Choosing the same file again, once corrected, counts as a change.
          event.target.value = "";
        }}
      />
      <Button
        variant="secondary"
        state={useButtonState(isPending, isSuccess)}
        onClick={() => input.current?.click()}
      >
        Import
      </Button>
    </Row>
  );
}

function Export() {
  const { mutate, error, isPending, isSuccess } = useExportOpml();
  return (
    <Row
      label="Export blogs"
      error={error}
      note={!error && "Your blogs and folders as an OPML file"}
    >
      <Button
        variant="secondary"
        state={useButtonState(isPending, isSuccess)}
        onClick={() => mutate()}
      >
        Export
      </Button>
    </Row>
  );
}

function Row({
  label,
  note,
  error,
  children,
}: {
  label: string;
  note: ReactNode;
  error: Error | null;
  children: ReactNode;
}) {
  return (
    <div className="min-h-row flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-text-2 font-medium">{label}</p>
        <div className="text-text-3 text-xs">{note}</div>
        {error && (
          <p role="alert" className="text-danger-ink text-xs">
            {errorMessage(error)}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function report({ imported, skipped }: OPMLImportResult) {
  if (imported + skipped === 0) return "That file has no blogs in it.";
  const blogs = imported === 1 ? "1 blog" : `${imported} blogs`;
  const added =
    imported > 0
      ? `Imported ${blogs}. ${imported === 1 ? "Its" : "Their"} posts are on the way.`
      : "Imported none.";
  return skipped > 0 ? `${added} Skipped ${skipped} with an address that doesn't work.` : added;
}

/** Pending, then a tick for a moment, then ready again (DESIGN-DIRECTIONS.md 4.1). */
function useButtonState(pending: boolean, succeeded: boolean): ButtonState {
  const [ticked, setTicked] = useState(false);
  useEffect(() => {
    if (pending || !succeeded) return setTicked(false);
    setTicked(true);
    const timer = setTimeout(() => setTicked(false), duration.success * 1000);
    return () => clearTimeout(timer);
  }, [pending, succeeded]);
  return pending ? "pending" : ticked ? "success" : "idle";
}
