declare global {
  interface Window {
    /** Render counts per component, in test builds only (e2e/shell.spec.ts). */
    __renders?: Record<string, number>;
  }
}

const enabled = process.env.NEXT_PUBLIC_RENDER_PROBE === "1";

/**
 * Counts this component's renders on window.__renders in builds made with
 * NEXT_PUBLIC_RENDER_PROBE=1, so the e2e suite can prove the shell never
 * re-renders on navigation. Compiled away everywhere else. A hook, so the
 * React Compiler never caches the call.
 */
export function useRenderCount(name: string) {
  if (!enabled || typeof window === "undefined") return;
  window.__renders ??= {};
  window.__renders[name] = (window.__renders[name] ?? 0) + 1;
}
