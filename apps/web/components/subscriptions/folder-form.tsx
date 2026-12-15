"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/kit/button";
import { errorMessage } from "@/lib/api/error-message";
import "@/components/kit/field.css";

interface FolderFormProps {
  initial?: string;
  /** The verb on the button: "Create" or "Save". */
  action: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

/**
 * Names a folder in place. It stays open, with the typed name kept, while the
 * API refuses the name; Escape or Cancel leaves.
 */
export function FolderForm({
  initial = "",
  action,
  pending,
  error,
  onSubmit,
  onCancel,
}: FolderFormProps) {
  const ref = useRef<HTMLInputElement>(null);
  const errorId = useId();

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  // Pressing the button moved the focus there: bring it back to the problem.
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);

  return (
    <form
      className="min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) onSubmit(ref.current?.value.trim() ?? "");
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="flex items-center gap-2">
        <input
          ref={ref}
          aria-label="Folder name"
          placeholder="Folder name"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          defaultValue={initial}
          readOnly={pending}
          dir="auto"
          autoComplete="off"
          maxLength={100}
          className="kit-input h-control bg-bg-2 text-text-1 placeholder:text-text-3 text-md max-w-80 min-w-0 flex-1 rounded-md border px-3"
        />
        <Button type="submit" state={pending ? "pending" : "idle"}>
          {action}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-danger-ink mt-1.5 text-xs">
          {errorMessage(error)}
        </p>
      )}
    </form>
  );
}
