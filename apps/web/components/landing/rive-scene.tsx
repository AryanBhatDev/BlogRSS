"use client";

import {
  Fit,
  Layout,
  RuntimeLoader,
  useRive,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceBoolean,
  useViewModelInstanceNumber,
} from "@rive-app/react-canvas";
import { useEffect, useSyncExternalStore } from "react";
import { EXPLAINER, type ExplainerStep } from "@/lib/landing/explainer";

// Self-hosted, so the page doesn't depend on unpkg.
RuntimeLoader.setWasmUrl(EXPLAINER.wasm);
RuntimeLoader.setWasmFallbackUrl(EXPLAINER.wasmFallback);

const PHONE = "(max-width: 767px)";

function usePhone() {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(PHONE);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

type SceneProps = {
  step: ExplainerStep;
  playing: boolean;
  hover: boolean;
  dark: boolean;
  onLoad: () => void;
  onError: () => void;
};

/** The Rive player, lazy-loaded by Explainer. A new artboard means a new player. */
export default function RiveScene(props: SceneProps) {
  const phone = usePhone();
  return <Player key={phone ? "phone" : "desktop"} phone={phone} {...props} />;
}

function Player({
  phone,
  step,
  playing,
  hover,
  dark,
  onLoad,
  onError,
}: SceneProps & { phone: boolean }) {
  const { rive, RiveComponent } = useRive({
    src: EXPLAINER.src,
    artboard: phone ? EXPLAINER.artboards.phone : EXPLAINER.artboards.desktop,
    stateMachines: EXPLAINER.stateMachine,
    autoplay: true,
    layout: new Layout({ fit: Fit.Contain }),
    onLoad,
    onLoadError: onError,
  });
  const viewModel = useViewModel(rive, { name: EXPLAINER.viewModel });
  const instance = useViewModelInstance(viewModel, { name: EXPLAINER.instance, rive });
  const p = EXPLAINER.properties;
  const play = useViewModelInstanceBoolean(p.play, instance);
  const stepValue = useViewModelInstanceNumber(p.step, instance);
  const hoverValue = useViewModelInstanceBoolean(p.hover, instance);
  const reduced = useViewModelInstanceBoolean(p.reduced, instance);
  const darkValue = useViewModelInstanceBoolean(p.dark, instance);

  // Paused, the scene shows the step's end state, so the state machine keeps running.
  useEffect(() => play.setValue(playing), [playing, play]);
  useEffect(() => stepValue.setValue(step), [step, stepValue]);
  useEffect(() => hoverValue.setValue(hover), [hover, hoverValue]);
  useEffect(() => darkValue.setValue(dark), [dark, darkValue]);
  // Under reduced motion the page shows posters and never loads this.
  useEffect(() => reduced.setValue(false), [reduced]);

  return <RiveComponent className="lp-explainer-canvas" aria-hidden />;
}
