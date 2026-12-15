"use client";

import { type MouseEvent, type PointerEvent, type RefObject, useRef } from "react";
import { flushSync } from "react-dom";
import { duration } from "@/lib/design/motion";
import { setDrawerOpen, useDrawer } from "./drawer-store";

/** Movement before a touch counts as a swipe rather than a tap or a scroll. */
const SLOP = 8;
/** A flick, in px per ms, decides by its direction however short it is. */
const FLICK = 0.3;
/** Otherwise the drawer closes once this much of it has been pulled away. */
const CLOSE_AT = 0.4;
/** How steeply --ease-drawer starts: 0.72 / 0.32. */
const EASE_START = 2.25;

interface Drag {
  pointer: number;
  x: number;
  y: number;
  /** Where the drawer was when the finger took hold of it. */
  from: number;
  swiping: boolean;
  recent: { x: number; at: number }[];
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Swipe to close, on the drawer and on the scrim beside it. While the finger
 * is down the drawer is the finger: `transform` is written straight to the
 * element, with no React state. When it lifts, a CSS transition carries on
 * from that spot at the speed the finger had, so it can be caught again.
 */
export function useDrawerSwipe(
  drawer: RefObject<HTMLElement | null>,
  scrim: RefObject<HTMLElement | null>,
) {
  const drag = useRef<Drag | null>(null);
  const swiped = useRef(false);
  const releasing = useRef(false);

  const place = (x: number) => {
    if (!drawer.current || !scrim.current) return;
    drawer.current.style.transition = scrim.current.style.transition = "none";
    drawer.current.style.transform = `translateX(${x}px)`;
    scrim.current.style.opacity = String(1 + Math.min(x, 0) / drawer.current.offsetWidth);
  };

  /** Back to the stylesheet, except when a release is choosing its own speed. */
  const clear = () => {
    if (releasing.current) return;
    for (const el of [drawer.current, scrim.current]) {
      el?.style.removeProperty("transition");
      el?.style.removeProperty("transform");
      el?.style.removeProperty("opacity");
    }
  };

  const release = (x: number, velocity: number, open: boolean) => {
    const el = drawer.current;
    const veil = scrim.current;
    if (!el || !veil) return;
    releasing.current = true;
    if (useDrawer.getState().open !== open) flushSync(() => setDrawerOpen(open));
    releasing.current = false;

    if (reducedMotion()) {
      // Nothing travels: it fades from where it was let go, or is back at once.
      const transform = el.style.transform;
      clear();
      if (!open) el.style.transform = transform;
      return;
    }
    const left = open ? Math.abs(x) : el.offsetWidth + x;
    const usual = (open ? duration.sheet : duration.sheetExit) * 1000;
    const speed = open ? velocity : -velocity;
    const ms = speed > 0 ? Math.min(usual, Math.max(120, (EASE_START * left) / speed)) : usual;
    el.style.transition = `transform ${ms}ms var(--ease-drawer), visibility 0s linear ${open ? 0 : ms}ms`;
    veil.style.transition = `opacity ${ms}ms var(--ease-drawer)`;
    el.style.removeProperty("transform");
    veil.style.removeProperty("opacity");
  };

  const end = (event: PointerEvent, cancelled: boolean) => {
    const d = drag.current;
    if (!d || event.pointerId !== d.pointer) return;
    drag.current = null;
    if (!d.swiping || !drawer.current) return;
    const x = new DOMMatrixReadOnly(getComputedStyle(drawer.current).transform).m41;
    const recent = d.recent.filter((s) => event.timeStamp - s.at < 80);
    const first = recent[0];
    const last = recent.at(-1);
    const velocity =
      first && last && last.at > first.at ? (last.x - first.x) / (last.at - first.at) : 0;
    const open =
      cancelled ||
      (Math.abs(velocity) > FLICK ? velocity > 0 : -x < drawer.current.offsetWidth * CLOSE_AT);
    release(x, velocity, open);
  };

  const handlers = {
    onPointerDown(event: PointerEvent) {
      swiped.current = false;
      // A mouse has the close button and the scrim; a second finger changes nothing.
      if (event.pointerType === "mouse" || drag.current || !drawer.current) return;
      if (!window.matchMedia("(max-width: 767.98px)").matches) return;
      const from = new DOMMatrixReadOnly(getComputedStyle(drawer.current).transform).m41;
      // Caught on its way in or out: it stops under the finger at once.
      const moving = drawer.current.getAnimations().length > 0 && !reducedMotion();
      if (moving) place(from);
      drag.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from,
        swiping: moving,
        recent: [],
      };
      if (moving) event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent) {
      const d = drag.current;
      if (!d || event.pointerId !== d.pointer) return;
      if (!d.swiping) {
        const across = Math.abs(event.clientX - d.x);
        const along = Math.abs(event.clientY - d.y);
        if (Math.max(across, along) < SLOP) return;
        if (along >= across) {
          // The list is being scrolled.
          drag.current = null;
          return;
        }
        d.swiping = true;
        d.x = event.clientX;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      swiped.current = true;
      d.recent.push({ x: event.clientX, at: event.timeStamp });
      if (d.recent.length > 12) d.recent.shift();
      const x = d.from + event.clientX - d.x;
      // It's already all the way out: past that it only gives a little.
      place(x > 0 ? x * 0.2 : x);
    },
    onPointerUp: (event: PointerEvent) => end(event, false),
    onPointerCancel: (event: PointerEvent) => end(event, true),
    /** The end of a swipe isn't a tap on whatever was under the finger. */
    onClickCapture(event: MouseEvent) {
      if (!swiped.current) return;
      swiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  return { handlers, clear };
}
