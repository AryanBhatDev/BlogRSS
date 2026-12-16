/**
 * The "How it works" explainer, a Rive file. Dropping it in:
 *   1. copy the runtime .riv and its posters into public/landing/
 *   2. fill in EXPLAINER below with the names from the Rive file
 * Until then the section shows its drawn poster (explainer-poster.tsx).
 */
export type ExplainerFile = {
  /** The runtime export, under public/. */
  src: string;
  /** Desktop (16:9) and phone (3:4) artboards. */
  artboards: { desktop: string; phone: string };
  stateMachine: string;
  /** The view model's boolean properties the page sets. */
  properties: { play: string; reduced: string; dark: string };
  /**
   * Still frames shown before load, on failure and under reduced motion. The
   * section is a light band in both schemes, so only light ones are needed.
   */
  posters?: { desktop: string; phone: string };
};

export const EXPLAINER: ExplainerFile | null = null;
