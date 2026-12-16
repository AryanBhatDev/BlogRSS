/**
 * TypeScript mirror of the motion tokens in `app/globals.css`
 * (`docs/design/DESIGN-DIRECTIONS.md` section 3.7), for Motion for React.
 * Durations are in seconds, as Motion expects. `motion.test.ts` keeps the two in step.
 */

export const ease = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
  drawer: [0.32, 0.72, 0, 1],
} as const;

export const duration = {
  instant: 0,
  fade: 0.1,
  hover: 0.12,
  press: 0.14,
  exit: 0.14,
  pop: 0.18,
  enter: 0.22,
  dialogExit: 0.16,
  sheet: 0.32,
  sheetExit: 0.22,
  toast: 0.4,
  success: 1.2,
  reveal: 0.6,
} as const;

/** Marketing hero only, never in app lists. */
export const stagger = 0.04;

export const pressScale = { button: 0.97, row: 0.98 } as const;

export const spring = {
  layout: { type: "spring", duration: 0.35, bounce: 0 },
} as const;
