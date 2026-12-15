import { useReducedMotion } from "motion/react";
import { duration, spring } from "@/lib/design/motion";

/**
 * How every row of the list moves: it glides when a blog changes folder, and
 * collapses when removed (DESIGN-DIRECTIONS.md 4.6). MotionConfig's reduced
 * motion doesn't cover layout animations, so they're switched off here.
 */
export function useRowMotion() {
  const still = useReducedMotion();
  return {
    layout: still ? false : "position",
    exit: { height: 0, opacity: 0 },
    transition: { ...spring.layout, opacity: { duration: duration.exit } },
  } as const;
}
