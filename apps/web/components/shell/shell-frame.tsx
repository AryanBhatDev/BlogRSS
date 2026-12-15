"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { setDrawerOpen, useDrawer } from "./drawer-store";
import { useDrawerSwipe } from "./use-drawer-swipe";
import "./shell.css";

/**
 * The window: the sidebar and the content panel side by side. Under 768px
 * the very same sidebar is a drawer over the panel, so opening it mounts and
 * re-renders nothing: only the attributes here change, and both sides are
 * elements made by the layout. The rail is CSS alone (shell.css).
 */
export function ShellFrame({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  const open = useDrawer((s) => s.open);
  const instant = useDrawer((s) => s.instant);
  const drawer = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const { handlers, clear } = useDrawerSwipe(drawer, scrim);

  // Focus goes in with the drawer and back to its button afterwards.
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    clear();
    document.getElementById(open ? "close-menu" : "open-menu")?.focus({ preventScroll: true });
  }, [open, clear]);

  useEffect(() => {
    if (!open) return;
    const close = () => setDrawerOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      // Escape may only be dropping an unfinished character in the search box.
      if (event.key === "Escape" && !event.isComposing) close();
    };
    const wide = window.matchMedia("(min-width: 768px)");
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", close);
    wide.addEventListener("change", close);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", close);
      wide.removeEventListener("change", close);
    };
  }, [open]);
  // Signing out or an error page takes the shell away with the drawer still out.
  useEffect(() => () => useDrawer.setState({ open: false }), []);

  const state = open ? "open" : "closed";
  return (
    <div className="flex h-dvh overflow-hidden">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a tap beside the drawer, next to its own Close button. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes it. */}
      <div
        ref={scrim}
        id="sidebar-scrim"
        className="shell-scrim"
        data-state={state}
        data-instant={instant || undefined}
        {...handlers}
        onClick={() => setDrawerOpen(false)}
      />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: it has a role, and only listens to the links and the form inside it. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Enter on a link is a click. */}
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-modal comes with the dialog role. */}
      <div
        ref={drawer}
        id="sidebar"
        role={open ? "dialog" : "complementary"}
        aria-modal={open || undefined}
        aria-label={open ? "Menu" : "Sidebar"}
        className="shell-sidebar w-sidebar flex shrink-0 flex-col"
        data-state={state}
        data-instant={instant || undefined}
        {...handlers}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          if (open && (event.target as Element).closest("a[href]")) setDrawerOpen(false);
        }}
        onSubmit={(event) => {
          const query = new FormData(event.target as HTMLFormElement).get("q");
          if (open && String(query ?? "").trim()) setDrawerOpen(false);
        }}
      >
        {sidebar}
      </div>
      <div
        inert={open}
        className="bg-bg-1 border-line-1 md:my-panel-inset md:mr-panel-inset flex min-w-0 flex-1 flex-col overflow-hidden md:rounded-lg md:border"
      >
        {children}
      </div>
    </div>
  );
}
