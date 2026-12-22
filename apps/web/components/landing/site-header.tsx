"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Mark } from "./mark";
import { SECTIONS } from "./sections";

// Radix's dialog loads when a finger or focus reaches the button, not with the page.
const loadMenu = () => import("./site-menu");
const SiteMenu = lazy(loadMenu);

/**
 * The landing page header (DESIGN-DIRECTIONS.md section 6): sticky, its
 * hairline only after 8px of scroll, a full-screen menu on phones.
 */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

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
          <button
            ref={buttonRef}
            type="button"
            className="lp-menu-button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={open}
            onPointerDown={loadMenu}
            onFocus={loadMenu}
            onClick={() => {
              setWanted(true);
              setOpen(true);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden className="size-4">
              <path d="M2.5 5.5h11M2.5 10.5h11" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
          {wanted && (
            <Suspense fallback={null}>
              <SiteMenu
                open={open}
                onOpenChange={setOpen}
                returnFocus={() => buttonRef.current?.focus()}
              />
            </Suspense>
          )}
        </div>
      </div>
    </header>
  );
}
