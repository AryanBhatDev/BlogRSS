"use client";

import { useEffect, useRef, useState } from "react";
import { CommandDialog } from "@/components/kit/command-dialog";
import { useRenderCount } from "@/lib/render-probe";
import { PaletteSearch } from "./palette-search";

/** Anything modal or menu-like that is open already and has the keyboard. */
const OPEN_LAYER = ':is([role="dialog"], [role="alertdialog"], [role="menu"])[data-state="open"]';

/**
 * The command palette. Cmd+K or Ctrl+K opens it from anywhere, text fields
 * included, and closes it again. It isn't a single-letter shortcut, so the
 * setting that turns those off leaves it alone.
 */
export function CommandPalette() {
  useRenderCount("CommandPalette");
  const [open, setOpen] = useState(false);
  const cameFrom = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || event.metaKey === event.ctrlKey) return;
      if (event.altKey || event.shiftKey || event.defaultPrevented) return;
      // Even when there's nothing to do: Ctrl+K is the address bar's in some browsers.
      event.preventDefault();
      if (event.repeat) return;
      if (open) {
        setOpen(false);
      } else if (!document.querySelector(OPEN_LAYER)) {
        cameFrom.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      label="Command palette"
      returnFocus={() => cameFrom.current}
    >
      <PaletteSearch onDone={() => setOpen(false)} />
    </CommandDialog>
  );
}
