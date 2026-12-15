"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import "./command-dialog.css";

interface CommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Its name, for screen readers only. */
  label: string;
  /** What gets focus after closing. */
  returnFocus: () => HTMLElement | null;
  children: ReactNode;
}

/**
 * The command palette's window (DESIGN-DIRECTIONS.md 4.9). Opened from the
 * keyboard many times a day, so it never animates. Focus starts on the first
 * control inside.
 */
export function CommandDialog({
  open,
  onOpenChange,
  label,
  returnFocus,
  children,
}: CommandDialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="kit-command-overlay" />
        <RadixDialog.Content
          className="kit-command"
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => {
            // This Escape drops an unfinished character, not the palette.
            if (event.isComposing) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus()?.focus({ preventScroll: true });
          }}
        >
          <RadixDialog.Title className="sr-only">{label}</RadixDialog.Title>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
