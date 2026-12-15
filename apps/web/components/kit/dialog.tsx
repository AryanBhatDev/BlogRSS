"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { useOpeningsOf } from "./use-openings";
import "./dialog.css";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Shown under the title. Leave out when the title and fields say enough. */
  description?: ReactNode;
  /** 400px to confirm, 520px for a form. */
  size?: "confirm" | "form";
  /**
   * What gets focus after closing. Needed because the dialog is opened by
   * state, not by a Radix trigger.
   */
  returnFocus?: () => HTMLElement | null;
  children: ReactNode;
}

/**
 * A modal dialog (DESIGN-DIRECTIONS.md 4.4). Its content mounts on open and
 * unmounts after the exit animation, so state kept in `children` starts fresh.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = "form",
  returnFocus,
  children,
}: DialogProps) {
  const { openings, keyboard, onceClosed } = useOpeningsOf(open);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        {/* Radix's inline style takes every click until it's gone; a closing one lets them through. */}
        <RadixDialog.Overlay
          className="kit-dialog-overlay"
          data-keyboard={keyboard || undefined}
          style={open ? undefined : { pointerEvents: "none" }}
        />
        <RadixDialog.Content
          key={openings}
          className="kit-dialog"
          data-keyboard={keyboard || undefined}
          data-size={size}
          {...(description ? {} : { "aria-describedby": undefined })}
          onCloseAutoFocus={(event) =>
            onceClosed(event, () => {
              if (!returnFocus) return;
              event.preventDefault();
              returnFocus()?.focus();
            })
          }
        >
          <RadixDialog.Title className="text-title text-text-1 font-semibold">
            {title}
          </RadixDialog.Title>
          {description && (
            <RadixDialog.Description className="text-md text-text-3 mt-1">
              {description}
            </RadixDialog.Description>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** The dialog's buttons, in DOM order: secondary, then primary. */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="kit-dialog-actions">{children}</div>;
}
