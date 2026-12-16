"use client";

import { type CSSProperties, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { usedKeyboard } from "@/lib/input-modality";

/**
 * For Radix layers that stay mounted while they animate out. Reopening one
 * then would revive the closing content, whose focus handling is already over,
 * and it would close itself again. Give the content `key={openings}`, so each
 * opening mounts fresh, and wrap its close handler in `onceClosed`, so the
 * outgoing content can't take the focus back from the new one.
 *
 * `keyboard` says whether this opening came from the keyboard: it only fades.
 * With `contentRef` on the content, `from` is how far the outgoing one had got
 * when it was reopened, for the new one to carry on from (menu.css).
 */
export function useOpenings() {
  const [openings, setOpenings] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const [from, setFrom] = useState<CSSProperties>();
  const contentRef = useRef<HTMLDivElement>(null);
  const open = useRef(false);
  return {
    openings,
    keyboard,
    from,
    contentRef,
    onOpenChange(next: boolean) {
      open.current = next;
      if (!next) return;
      const leaving = contentRef.current && getComputedStyle(contentRef.current);
      setFrom(
        leaving
          ? ({
              "--kit-from-opacity": leaving.opacity,
              "--kit-from-scale": leaving.scale,
            } as CSSProperties)
          : undefined,
      );
      setKeyboard(usedKeyboard());
      setOpenings((n) => n + 1);
    },
    onceClosed: onceClosedWhile(open),
  };
}

/**
 * A close handler that runs only once the layer is closed: while it is open
 * (reopened, with this outgoing content still mounted) it does nothing.
 */
function onceClosedWhile(open: RefObject<boolean>) {
  return (event: Event, handler?: (event: Event) => void) => {
    if (open.current) event.preventDefault();
    else handler?.(event);
  };
}

/** The same for a dialog whose `open` is a prop. Reopened, it starts over. */
export function useOpeningsOf(open: boolean) {
  const [wasOpen, setWasOpen] = useState(false);
  const [openings, setOpenings] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOpenings(openings + 1);
      setKeyboard(usedKeyboard());
    }
  }
  const isOpen = useRef(open);
  useLayoutEffect(() => {
    isOpen.current = open;
  }, [open]);
  return {
    openings,
    keyboard,
    onceClosed: onceClosedWhile(isOpen),
  };
}
