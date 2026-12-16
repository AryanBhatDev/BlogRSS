/**
 * The "How it works" explainer: public/landing/rive/blogs.riv. One state
 * machine and one view model drive both artboards; the page sets the step
 * and whether it plays. Posters stand in under reduced motion, before load
 * and if the file fails.
 */
export const EXPLAINER = {
  src: "/landing/rive/blogs.riv",
  // The runtime's wasm, served from here instead of unpkg. Copies of the
  // installed @rive-app/canvas files; explainer.test.ts keeps them in step.
  wasm: "/landing/rive/rive.wasm",
  wasmFallback: "/landing/rive/rive_fallback.wasm",
  artboards: { desktop: "HowItWorks", phone: "HowItWorksPhone" },
  stateMachine: "HowItWorks",
  viewModel: "HowItWorks",
  instance: "Default",
  properties: { play: "play", step: "step", hover: "hover", reduced: "reduced", dark: "dark" },
} as const;

export type ExplainerStep = 1 | 2 | 3;

/** A step's still: 1536×864 on desktop, 900×1200 on phones (light only there). */
export function posterFor(step: ExplainerStep, layout: "desktop" | "phone", dark: boolean) {
  const scheme = layout === "desktop" && dark ? "dark" : "light";
  return `/landing/rive/poster-${layout}-step${step}-${scheme}.png`;
}
