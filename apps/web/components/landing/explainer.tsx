"use client";

import { lazy, Suspense, useRef, useState } from "react";
import { EXPLAINER } from "@/lib/landing/explainer";
import { ExplainerPoster } from "./explainer-poster";
import { useInView, useLoopPlaying } from "./use-loop";

// The Rive runtime (and its WebAssembly) loads only when the scene nears the screen.
const RiveScene = lazy(() => import("./rive-scene"));

/**
 * The explainer's one slot: the poster always, the Rive scene on top of it
 * once the file is configured, the section is near and motion is allowed.
 * If the file fails, the poster simply stays.
 */
export function Explainer() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, "400px");
  const { playing, reduced } = useLoopPlaying(ref);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [wanted, setWanted] = useState(false);
  if (near && !wanted) setWanted(true);

  return (
    <div ref={ref} className="lp-explainer" data-loaded={loaded || undefined}>
      <ExplainerPoster file={EXPLAINER} />
      {EXPLAINER && wanted && !reduced && !failed && (
        <Suspense fallback={null}>
          <RiveScene
            file={EXPLAINER}
            playing={playing}
            dark={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </Suspense>
      )}
    </div>
  );
}
