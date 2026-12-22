"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Mark } from "./mark";
import { SECTIONS } from "./sections";

/** The phone's full-screen menu. Loaded by SiteHeader when someone reaches for it. */
export default function SiteMenu({
  open,
  onOpenChange,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          className="lp-menu"
          aria-describedby={undefined}
          // The button that opened it is outside, so focus goes back by hand.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus();
          }}
        >
          <div className="lp-wrap lp-header-row">
            <Dialog.Title className="lp-brand">
              <Mark />
              BlogRSS
            </Dialog.Title>
            <Dialog.Close className="lp-menu-button" aria-label="Close menu">
              <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </Dialog.Close>
          </div>
          <nav aria-label="Sections" className="lp-wrap">
            {SECTIONS.map((s) => (
              <a
                key={s.href}
                href={s.href}
                className="lp-menu-row"
                onClick={() => onOpenChange(false)}
              >
                {s.label}
              </a>
            ))}
            <a href="/login" className="lp-menu-row">
              Log in
            </a>
          </nav>
          <div className="lp-wrap lp-menu-cta">
            <a href="/register" className="lp-pill" data-variant="primary" data-size="lg">
              Start free
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
