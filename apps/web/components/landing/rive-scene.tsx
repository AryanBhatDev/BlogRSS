"use client";

import { Fit, Layout, useRive, useViewModelInstanceBoolean } from "@rive-app/react-canvas";
import { useEffect, useSyncExternalStore } from "react";
import type { ExplainerFile } from "@/lib/landing/explainer";

const PHONE = "(max-width: 767px)";

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** The Rive player, lazy-loaded by Explainer. Drives the view model's play, reduced and dark. */
export default function RiveScene({
  file,
  playing,
  dark,
  onLoad,
  onError,
}: {
  file: ExplainerFile;
  playing: boolean;
  /** The section's scheme: the lab band is always light. */
  dark: boolean;
  onLoad: () => void;
  onError: () => void;
}) {
  const phone = useMedia(PHONE);
  const { rive, RiveComponent } = useRive({
    src: file.src,
    artboard: phone ? file.artboards.phone : file.artboards.desktop,
    stateMachines: file.stateMachine,
    autoplay: true,
    autoBind: true,
    layout: new Layout({ fit: Fit.Contain }),
    onLoad,
    onLoadError: onError,
  });
  const instance = rive?.viewModelInstance;
  const play = useViewModelInstanceBoolean(file.properties.play, instance);
  const reduced = useViewModelInstanceBoolean(file.properties.reduced, instance);
  const darkProperty = useViewModelInstanceBoolean(file.properties.dark, instance);

  useEffect(() => {
    play.setValue(playing);
    if (playing) rive?.play();
    else rive?.pause();
  }, [playing, rive, play]);
  useEffect(() => reduced.setValue(false), [reduced]);
  useEffect(() => darkProperty.setValue(dark), [dark, darkProperty]);

  return <RiveComponent className="lp-explainer-canvas" aria-hidden />;
}
