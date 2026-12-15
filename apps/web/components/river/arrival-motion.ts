import { spring } from "motion";
import { animate } from "motion/mini";
import { useLayoutEffect, useRef } from "react";
import { duration, ease, spring as springs } from "@/lib/design/motion";
import { scrollParent } from "./scroll-parent";

/** Only the first new rows animate; any more simply appear. */
const MAX_ANIMATED = 10;

const seconds = (s: number) => s * 1000;

const rowsOf = (list: HTMLElement | null) =>
  [...(list?.children ?? [])].filter((el) => el instanceof HTMLElement);

/**
 * The arrival motion (DESIGN-DIRECTIONS.md section 5). `prepare` scrolls the
 * river to the top and notes where its rows are; once the new rows are in
 * the list, they rise and fade in while the rows below move down to make
 * room. Runs on the elements through the Web Animations API, so no row
 * re-renders and only transform and opacity change.
 */
export function useArrivalMotion(ids: string[] | undefined) {
  const listRef = useRef<HTMLUListElement>(null);
  const before = useRef<{ ids: Set<string>; tops: Map<string, number>; height: number } | null>(
    null,
  );

  const prepare = (pill: HTMLElement) => {
    const panel = scrollParent(pill);
    panel?.scrollTo({ top: 0, behavior: "instant" });
    const bottom = panel?.getBoundingClientRect().bottom ?? window.innerHeight;
    const tops = new Map<string, number>();
    for (const row of rowsOf(listRef.current)) {
      const { top } = row.getBoundingClientRect();
      if (top > bottom) break;
      tops.set(row.dataset.postId ?? "", top);
    }
    before.current = { ids: new Set(ids), tops, height: panel?.clientHeight ?? window.innerHeight };
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the list's ids change.
  useLayoutEffect(() => {
    const from = before.current;
    if (!from) return;
    before.current = null;
    // The pill that had focus is gone; carry on from the top of the list.
    listRef.current?.focus({ preventScroll: true });

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rows = rowsOf(listRef.current);
    const isNew = (row: HTMLElement) => !from.ids.has(row.dataset.postId ?? "");

    // Measure every row before animating any.
    const moves = rows.flatMap((row) => {
      const was = from.tops.get(row.dataset.postId ?? "");
      const distance = was === undefined ? 0 : was - row.getBoundingClientRect().top;
      return distance === 0 ? [] : [{ row, distance }];
    });
    // The old rows move as one list, or not at all: pushed further than half
    // the panel, they would streak across the new rows, so they're just there.
    const slide = moves.every(({ distance }) => Math.abs(distance) <= from.height / 2);

    for (const row of rows.filter(isNew).slice(0, MAX_ANIMATED)) {
      row.animate(
        still
          ? { opacity: [0, 1] }
          : { opacity: [0, 1], transform: ["translateY(-8px)", "translateY(0)"] },
        { duration: seconds(duration.enter), easing: `cubic-bezier(${ease.out.join(", ")})` },
      );
      const hold = seconds(duration.success);
      const total = hold + seconds(duration.toast);
      row.animate(
        [{ opacity: 1 }, { opacity: 1, offset: hold / total, easing: "ease" }, { opacity: 0 }],
        { duration: total, pseudoElement: "::before" },
      );
    }

    if (still || !slide) return;
    for (const { row, distance } of moves) {
      animate(
        row,
        { transform: [`translateY(${distance}px)`, "translateY(0px)"] },
        { ...springs.layout, type: spring },
      ).then(() => {
        row.style.transform = "";
      });
    }
  }, [ids]);

  return { listRef, prepare };
}
