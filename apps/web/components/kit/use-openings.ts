"use client";

import { useRef, useState } from "react";

/**
 * For Radix menus and popovers with an exit animation. Reopening during that
 * animation would revive the closing content, whose focus handling is already
 * over, and it would close itself again. Give the content `key={openings}`, so
 * each opening mounts fresh, and wrap its close handler in `onceClosed`, so the
 * outgoing content can't take the focus back from the new one.
 */
export function useOpenings() {
  const [openings, setOpenings] = useState(0);
  const open = useRef(false);
  return {
    openings,
    onOpenChange(next: boolean) {
      open.current = next;
      if (next) setOpenings((n) => n + 1);
    },
    onceClosed(event: Event, handler?: (event: Event) => void) {
      if (open.current) event.preventDefault();
      else handler?.(event);
    },
  };
}
