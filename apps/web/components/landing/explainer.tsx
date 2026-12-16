"use client";

import { lazy, type RefObject, Suspense, useState, useSyncExternalStore } from "react";
import { type ExplainerStep, posterFor } from "@/lib/landing/explainer";

// The Rive runtime (and its WebAssembly) loads only when the scene nears the screen.
const RiveScene = lazy(() => import("./rive-scene"));

/** The scheme where the explainer sits (the lab band is light in both). */
function useDarkAt(ref: RefObject<HTMLElement | null>) {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(prefers-color-scheme: dark)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => (ref.current ? getComputedStyle(ref.current).colorScheme === "dark" : false),
    () => false,
  );
}

/**
 * The explainer's slot: the step's poster always, the Rive scene over it
 * once the section is near and motion is allowed. If the file fails, the
 * poster simply stays.
 */
export function Explainer({
  step,
  near,
  playing,
  reduced,
  frameRef,
}: {
  step: ExplainerStep;
  near: boolean;
  playing: boolean;
  reduced: boolean;
  frameRef: RefObject<HTMLDivElement | null>;
}) {
  const dark = useDarkAt(frameRef);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [hover, setHover] = useState(false);
  if (near && !wanted) setWanted(true);

  return (
    <div
      ref={frameRef}
      className="lp-explainer"
      data-loaded={loaded || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <picture className="lp-explainer-poster">
        <source
          media="(max-width: 767px)"
          srcSet={posterFor(step, "phone", dark)}
          width={900}
          height={1200}
        />
        <img
          src={posterFor(step, "desktop", dark)}
          alt=""
          width={1536}
          height={864}
          loading="lazy"
          decoding="async"
        />
      </picture>
      {wanted && !reduced && !failed && (
        <Suspense fallback={null}>
          <RiveScene
            step={step}
            playing={playing}
            hover={hover}
            dark={dark}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </Suspense>
      )}
    </div>
  );
}
