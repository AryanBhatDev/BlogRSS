import { describe, expect, it } from "vitest";
import { DEMO_FEEDS, DEMO_STEPS, demoView, FINISHED_STEP, nextStep } from "./hero-script";

describe("the hero's scripted river", () => {
  it("loops in about nine seconds", () => {
    const total = DEMO_STEPS.reduce((sum, step) => sum + step.ms, 0);
    expect(total).toBeGreaterThanOrEqual(8500);
    expect(total).toBeLessThanOrEqual(10_000);
    expect(nextStep(DEMO_STEPS.length - 1)).toBe(0);
  });

  it("starts with no pill and ends with the new posts in the river", () => {
    expect(demoView(0).pill).toBeNull();
    const finished = demoView(FINISHED_STEP);
    expect(finished.pill).toBeNull();
    expect(finished.ids.length).toBeGreaterThan(demoView(0).ids.length);
  });

  it("holds new posts in a pill that names how many, before any row moves", () => {
    const waiting = DEMO_STEPS.findIndex((s) => s.name === "pill");
    const view = demoView(waiting);
    expect(view.ids).toEqual(demoView(0).ids);
    expect(view.pill?.label).toBe(`${view.pill?.colors.length} new posts`);
  });

  it("keeps every sidebar count equal to the unread rows of its feed plus older posts", () => {
    for (let step = 0; step < DEMO_STEPS.length; step++) {
      const view = demoView(step);
      for (const feed of DEMO_FEEDS) {
        const unreadRows = view.rows.filter(
          (r) => r.feedId === feed.id && r.readAt === null,
        ).length;
        expect(view.counts[feed.id]).toBe(feed.olderUnread + unreadRows);
      }
    }
  });

  it("gives the pill the colours of the posts that arrive", () => {
    const waiting = demoView(DEMO_STEPS.findIndex((s) => s.name === "pill"));
    const arrived = demoView(FINISHED_STEP);
    const newRows = arrived.rows.filter((r) => !waiting.ids.includes(r.id));
    const colours = newRows.map((r) => DEMO_FEEDS.find((f) => f.id === r.feedId)?.color);
    expect(waiting.pill?.colors).toEqual(colours);
  });
});
