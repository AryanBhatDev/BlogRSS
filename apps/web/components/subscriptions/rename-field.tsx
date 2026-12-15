"use client";

import { useEffect, useRef } from "react";
import "@/components/kit/field.css";

interface RenameFieldProps {
  initial: string;
  /** The new name, trimmed. Empty means "use the feed's own title". */
  onSave: (title: string) => void;
  onCancel: () => void;
}

/** The title, editable in place: Enter or leaving the field saves, Escape cancels. */
export function RenameField({ initial, onSave, onCancel }: RenameFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  function finish(save: boolean) {
    if (done.current) return;
    done.current = true;
    if (save) onSave(ref.current?.value.trim() ?? initial);
    else onCancel();
  }

  return (
    <input
      ref={ref}
      aria-label="Name"
      defaultValue={initial}
      dir="auto"
      maxLength={200}
      className="kit-input h-control-sm bg-bg-2 text-text-1 -my-1 -ml-2 w-full rounded-sm border px-2 text-sm"
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          finish(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(true)}
    />
  );
}
