"use client";

import { useEffect, useRef, useState } from "react";
import type { ExplainerStep } from "@/lib/landing/explainer";
import { Explainer } from "./explainer";
import { useInView, useLoopPlaying } from "./use-loop";

const STEPS = [
  {
    title: "Paste a blog's address",
    body: "The site's own address is enough. BlogRSS follows its feed link, or tries the usual places such as /feed and /rss.xml.",
  },
  {
    title: "Posts flow into one river",
    body: "Each feed is checked on its own schedule, every 15 minutes to once a day, and its new posts join one list, newest first, in its colour.",
  },
  {
    title: "Read it in your own type",
    body: "Open a post and the page steps back: the article in your own text size, line width and font, with nothing else moving.",
  },
];

const STEP_MS = 6000;

/**
 * The sticky step list drives the explainer: it moves through the steps by
 * itself while on screen, until the visitor picks one.
 */
export function HowSteps() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<ExplainerStep>(1);
  const [picked, setPicked] = useState(false);
  const near = useInView(frameRef, "400px");
  const { playing, reduced } = useLoopPlaying(frameRef);
  const advancing = playing && !picked;

  useAdvance(advancing, step, () => setStep((s) => ((s % 3) + 1) as ExplainerStep));

  return (
    <div className="lp-how">
      <ol className="lp-steps">
        {STEPS.map((s, i) => {
          const n = (i + 1) as ExplainerStep;
          return (
            <li key={s.title}>
              <button
                type="button"
                className="lp-step"
                aria-current={n === step ? "step" : undefined}
                onClick={() => {
                  setPicked(true);
                  setStep(n);
                }}
              >
                <span className="lp-step-num">{String(n).padStart(2, "0")}</span>
                <span className="lp-step-title">{s.title}</span>
                <span className="lp-step-body">{s.body}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <Explainer step={step} near={near} playing={playing} reduced={reduced} frameRef={frameRef} />
    </div>
  );
}

function useAdvance(on: boolean, step: number, next: () => void) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: restarts the timer on each step.
  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(next, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [on, step]);
}
