"use client";

import { type RefObject, useEffect } from "react";

/**
 * Pictures whose size the feed didn't give hold a 3:2 place (article.css).
 * One that has loaded before it's on screen takes its real size there,
 * where nobody sees the text below it move. One already on screen keeps the
 * place it was given, and the picture sits inside it.
 */
export function usePictureSizes(ref: RefObject<HTMLElement | null>, html: string | undefined) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: new HTML brings new pictures.
  useEffect(() => {
    const article = ref.current;
    if (!article) return;
    const settle = (img: HTMLImageElement) => {
      if (img.dataset.unsized === undefined) return;
      if (img.getBoundingClientRect().top > window.innerHeight) delete img.dataset.unsized;
      else img.dataset.unsized = "loaded";
    };
    // These events don't bubble, so they're caught on the way down.
    const onSettled = (event: Event) => {
      if (event.target instanceof HTMLImageElement) settle(event.target);
    };
    article.addEventListener("load", onSettled, true);
    article.addEventListener("error", onSettled, true);
    for (const img of article.querySelectorAll("img")) if (img.complete) settle(img);
    return () => {
      article.removeEventListener("load", onSettled, true);
      article.removeEventListener("error", onSettled, true);
    };
  }, [ref, html]);
}
