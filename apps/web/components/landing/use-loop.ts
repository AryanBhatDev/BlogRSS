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
 * allowed, and not paused by hover or by the visitor.
 */
export function useLoopPlaying(
  ref: RefObject<Element | null>,
  { hovered = false, paused = false } = {},
) {
  const inView = useInView(ref);
  const visible = usePageVisible();
  const reduced = useReducedMotion();
  return { playing: inView && visible && !reduced && !hovered && !paused, reduced };
}
