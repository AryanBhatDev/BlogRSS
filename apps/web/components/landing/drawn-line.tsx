"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./use-loop";

/**
 * The page's second dealt moment: the river drawn as one line that three
 * feed dots join, drawing itself in once when it first comes into view.
 * Already drawn without JavaScript and under reduced motion.
 */
export function DrawnLine() {
  const ref = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const [state, setState] = useState<"drawn" | "waiting" | "drawing">("drawn");

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    // Only hide it if it's still below the screen, so nothing visible blinks.
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setState("waiting");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState("drawing");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <svg ref={ref} viewBox="0 0 480 64" aria-hidden className="lp-line" data-state={state}>
      <path
        className="lp-line-path"
        pathLength={1}
        d="M8 40 C 88 40, 104 18, 176 18 S 272 46, 336 46 S 432 26, 472 26"
      />
      <circle
        className="lp-line-dot fill-feed-teal-dot"
        cx="176"
        cy="18"
        r="6"
        style={{ transitionDelay: "380ms" }}
      />
      <circle
        className="lp-line-dot fill-feed-amber-dot"
        cx="336"
        cy="46"
        r="6"
        style={{ transitionDelay: "620ms" }}
      />
      <circle
        className="lp-line-dot fill-feed-pink-dot"
        cx="472"
        cy="26"
        r="6"
        style={{ transitionDelay: "860ms" }}
      />
    </svg>
  );
}
