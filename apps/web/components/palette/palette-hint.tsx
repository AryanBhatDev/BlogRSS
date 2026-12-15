"use client";

import { useSyncExternalStore } from "react";
import { Kbd } from "@/components/kit/kbd";

const never = () => () => {};

/** The command palette's shortcut, named for this keyboard. The server can't know which. */
export function PaletteHint() {
  const mac = useSyncExternalStore(
    never,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => null,
  );
  if (mac === null) return null;
  return (
    <span className="search-hint">
      <Kbd always>{mac ? "⌘K" : "Ctrl K"}</Kbd>
    </span>
  );
}
