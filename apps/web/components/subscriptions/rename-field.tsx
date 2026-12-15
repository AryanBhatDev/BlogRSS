"use client";

import { useEffect, useRef } from "react";
import "@/components/kit/field.css";

interface RenameFieldProps {
  initial: string;
  /**
   * The new name, trimmed, or null when cancelled. Empty means "use the feed's
   * own title". `byKeyboard` is false when the reader had already left the field.
   */
  onClose: (title: string | null, byKeyboard: boolean) => void;
}

/** The title, editable in place: Enter or leaving the field saves, Escape cancels. */
export function RenameField({ initial, onClose }: RenameFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  function finish(save: boolean, byKeyboard: boolean) {
    if (done.current) return;
    done.current = true;
    onClose(save ? (ref.current?.value.trim() ?? initial) : null, byKeyboard);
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
          finish(true, true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false, true);
        }
      }}
      onBlur={() => finish(true, false)}
    />
  );
}
