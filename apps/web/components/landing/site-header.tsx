"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { Mark } from "./mark";
import { SECTIONS } from "./sections";

/**
 * The landing page header (DESIGN-DIRECTIONS.md section 6): sticky, its
 * hairline only after 8px of scroll, a full-screen menu on phones.
 */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="lp-header" data-scrolled={scrolled || undefined}>
      <div className="lp-wrap lp-header-row">
        <a href="/" className="lp-brand">
          <Mark />
          BlogRSS
        </a>
        <nav aria-label="Sections" className="lp-header-links">
          {SECTIONS.map((s) => (
            <a key={s.href} href={s.href} className="lp-header-link">
              {s.label}
            </a>
          ))}
        </nav>
        <div className="lp-header-actions">
          <a href="/login" className="lp-pill" data-variant="ghost">
            Log in
          </a>
          <a href="/register" className="lp-pill" data-variant="primary">
            Start free
          </a>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger className="lp-menu-button" aria-label="Open menu">
              <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                <path d="M2.5 5.5h11M2.5 10.5h11" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Content className="lp-menu" aria-describedby={undefined}>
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
                      onClick={() => setOpen(false)}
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
        </div>
      </div>
    </header>
  );
}
