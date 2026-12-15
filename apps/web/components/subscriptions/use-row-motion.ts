import { useReducedMotion } from "motion/react";
import { duration, spring } from "@/lib/design/motion";

/**
 * How every row of the list moves: it glides when a blog changes folder, and
 * collapses when removed (DESIGN-DIRECTIONS.md 4.6). With reduced motion it
 * only fades: MotionConfig would close the gap before the fade could be seen,
 * and doesn't cover layout animations at all.
 */
export function useRowMotion() {
  const still = useReducedMotion();
  return {
    layout: still ? false : "position",
    exit: still ? { opacity: 0 } : { height: 0, opacity: 0 },
    transition: { ...spring.layout, opacity: { duration: duration.exit } },
  } as const;
}
