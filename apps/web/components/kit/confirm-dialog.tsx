"use client";

import * as RadixDialog from "@radix-ui/react-alert-dialog";
import type { ReactNode } from "react";
import { Button } from "./button";
import { DialogActions } from "./dialog";
import { useOpeningsOf } from "./use-openings";
import "./dialog.css";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** States the action: "Unsubscribe from Field Notes". */
  title: ReactNode;
  /** States the consequence. */
  description: ReactNode;
  /** The verb on the button: "Unsubscribe". */
  action: string;
  onConfirm: () => void;
  pending?: boolean;
  /** Why the last attempt failed, shown above the buttons. */
  error?: string | null;
  /** Called once closed: move focus to where the reader should carry on. */
  onClosed: () => void;
}

/**
 * Asks before something is removed (DESIGN-DIRECTIONS.md 4.4). Looks and moves
 * like Dialog; as an alert dialog, focus starts on Cancel and a click outside
 * doesn't close it.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
  pending,
  error,
  onClosed,
}: ConfirmDialogProps) {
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
          data-size="confirm"
          onCloseAutoFocus={(event) =>
            onceClosed(event, () => {
              event.preventDefault();
              onClosed();
            })
          }
        >
          <RadixDialog.Title
            dir="auto"
            className="text-title text-text-1 font-semibold wrap-anywhere"
          >
            {title}
          </RadixDialog.Title>
          <RadixDialog.Description className="text-md text-text-3 mt-1">
            {description}
          </RadixDialog.Description>
          {error && (
            <p role="alert" className="text-danger-ink mt-3 text-sm">
              {error}
            </p>
          )}
          <div className="mt-5">
            <DialogActions>
              <RadixDialog.Cancel asChild>
                <Button variant="secondary">Cancel</Button>
              </RadixDialog.Cancel>
              <Button variant="danger" state={pending ? "pending" : "idle"} onClick={onConfirm}>
                {action}
              </Button>
            </DialogActions>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
