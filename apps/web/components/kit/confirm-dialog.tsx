"use client";

import * as RadixDialog from "@radix-ui/react-alert-dialog";
import type { ReactNode } from "react";
import { Button } from "./button";
import "./confirm-dialog.css";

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

/** Asks before something is removed (DESIGN-DIRECTIONS.md 4.4). Focus starts on Cancel. */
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
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="kit-confirm-scrim" />
        <RadixDialog.Content
          className="kit-confirm"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
        >
          <RadixDialog.Title dir="auto" className="kit-confirm-title">
            {title}
          </RadixDialog.Title>
          <RadixDialog.Description className="kit-confirm-description">
            {description}
          </RadixDialog.Description>
          {error && (
            <p role="alert" className="text-danger-ink mt-3 text-sm">
              {error}
            </p>
          )}
          <div className="kit-confirm-actions">
            <RadixDialog.Cancel asChild>
              <Button variant="secondary">Cancel</Button>
            </RadixDialog.Cancel>
            <Button variant="danger" state={pending ? "pending" : "idle"} onClick={onConfirm}>
              {action}
            </Button>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
