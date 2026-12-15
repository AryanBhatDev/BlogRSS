"use client";

import { setDrawerOpen, useDrawer } from "./drawer-store";

const BUTTON =
  "icon-button touch-target size-control text-text-3 grid shrink-0 place-items-center rounded-md md:hidden";

/** Opens the sidebar as a drawer, from a phone's header. */
export function OpenMenuButton() {
  const open = useDrawer((s) => s.open);
  return (
    <button
      type="button"
      id="open-menu"
      aria-label="Open menu"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls="sidebar"
      onClick={() => setDrawerOpen(true)}
      className={`${BUTTON} -ml-2`}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none">
        <path
          d="M2 4.5h12M2 8h12M2 11.5h12"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

/** Inside the drawer: for keyboards and screen readers, which can't swipe or tap beside it. */
export function CloseMenuButton() {
  return (
    <button
      type="button"
      id="close-menu"
      aria-label="Close menu"
      onClick={() => setDrawerOpen(false)}
      className={BUTTON}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none">
        <path
          d="M4 4l8 8M12 4l-8 8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
