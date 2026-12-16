"use client";

import { type RefObject, useEffect, useState, useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the visitor asked for less motion. The server assumes they did, so it renders the finished state. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => true,
  );
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** False while the tab is hidden. */
export function usePageVisible() {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => false,
  );
}

/** Whether the element is (nearly) on screen. */
export function useInView(ref: RefObject<Element | null>, rootMargin = "0px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? false),
      {
        rootMargin,
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

// The visitor's "Pause animations", one switch for every loop on the page,
// kept for the visit (WCAG 2.2.2).
const PAUSED_KEY = "blogrss-landing-paused";
const pauseListeners = new Set<() => void>();
// What this page set, which outlives storage being off.
let memoryPaused: boolean | null = null;

function readPaused() {
  try {
    return window.sessionStorage.getItem(PAUSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Pauses or plays every loop on the landing page, for the rest of the visit. */
export function setLoopsPaused(paused: boolean) {
  try {
    if (paused) window.sessionStorage.setItem(PAUSED_KEY, "1");
    else window.sessionStorage.removeItem(PAUSED_KEY);
  } catch {
    // Storage can be off; the choice then lasts until the page reloads.
  }
  memoryPaused = paused;
  for (const listener of pauseListeners) listener();
}

/** Whether the visitor paused the page's animations. */
export function useLoopsPaused() {
  return useSyncExternalStore(
    (onChange) => {
      pauseListeners.add(onChange);
      return () => pauseListeners.delete(onChange);
    },
    () => memoryPaused ?? readPaused(),
    () => false,
  );
}

/**
 * Steps through `durations` (ms each) while `playing`, wrapping at the end.
 * Pausing keeps the current step; playing again gives it its full time.
 */
export function useStepper(durations: readonly number[], playing: boolean, initial = 0) {
  const [step, setStep] = useState(initial);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => setStep((s) => (s + 1) % durations.length),
      durations[step] ?? 1000,
    );
    return () => window.clearTimeout(timer);
  }, [durations, playing, step]);
  return [step, setStep] as const;
}

/**
 * The play state every landing loop shares: on screen, tab visible, motion
 * allowed, and not paused by hover, by its own interaction or by the
 * visitor's "Pause animations". `still` is true when the loop should show
 * its finished state (reduced motion or paused by the visitor).
 */
export function useLoopPlaying(
  ref: RefObject<Element | null>,
  { hovered = false, paused = false } = {},
) {
  const inView = useInView(ref);
  const visible = usePageVisible();
  const reduced = useReducedMotion();
  const pausedByVisitor = useLoopsPaused();
  const still = reduced || pausedByVisitor;
  return { playing: inView && visible && !still && !hovered && !paused, reduced, still };
}

/**
 * A stepped loop that rests on `rest` (its finished state) while still, and
 * plays on from there.
 */
export function useRestingStepper(
  durations: readonly number[],
  playing: boolean,
  still: boolean,
  rest: number,
) {
  const [step, setStep] = useStepper(durations, playing, rest);
  // Paused, the loop goes back to rest, so playing again starts from what's shown.
  if (still && step !== rest) setStep(rest);
  return still ? rest : step;
}
