import { useLayoutEffect } from "react";

declare global {
  interface Window {
    /** Committed renders per component, in test builds only (e2e/shell.spec.ts). */
    __renders?: Record<string, number>;
  }
}

const enabled = process.env.NEXT_PUBLIC_RENDER_PROBE === "1";

/**
 * Counts this component's committed renders on window.__renders in builds
 * made with NEXT_PUBLIC_RENDER_PROBE=1, so the e2e suite can prove the shell
 * never re-renders on navigation. A no-op everywhere else.
 *
 * Commits, not calls of the component: React may call a component more than
 * once for a single commit (a hydration pass it throws away and starts over,
 * say), and those calls never reach the page. The effect has no dependency
 * list, so it runs after every commit that rendered this component.
 */
export const useRenderCount: (name: string) => void = enabled
  ? (name) => {
      useLayoutEffect(() => {
        window.__renders ??= {};
        window.__renders[name] = (window.__renders[name] ?? 0) + 1;
      });
    }
  : () => {};
