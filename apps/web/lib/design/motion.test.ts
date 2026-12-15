import { describe, expect, it } from "vitest";
import { declarationsFor, readStylesheet } from "./css-tokens";
import { duration, ease, pressScale, spring, stagger } from "./motion";

const css = readStylesheet();
const theme = declarationsFor(css, "@theme");
const root = declarationsFor(css, ":root");
const reduced = declarationsFor(css, "@media (prefers-reduced-motion: reduce) :root");

function cubicBezier(value: string | undefined): number[] {
  const match = value?.match(/^cubic-bezier\(([^)]+)\)$/);
  if (!match) throw new Error(`not a cubic-bezier: ${value}`);
  return (match[1] as string).split(",").map(Number);
}

function seconds(value: string | undefined): number {
  const match = value?.match(/^(\d+(?:\.\d+)?)ms$/);
  if (!match) throw new Error(`not a millisecond duration: ${value}`);
  return Number(match[1]) / 1000;
}

describe("motion tokens: CSS and TypeScript agree", () => {
  it.each([
    ["ease-out", ease.out],
    ["ease-in-out", ease.inOut],
    ["ease-drawer", ease.drawer],
  ])("--%s matches", (name, curve) => {
    expect(cubicBezier(theme.get(name))).toEqual([...curve]);
  });

  it("--ease-hover is the CSS ease keyword", () => {
    expect(theme.get("ease-hover")).toBe("ease");
  });

  it.each(Object.entries(duration))("--dur-%s matches", (name, value) => {
    const cssName = `dur-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    expect(seconds(root.get(cssName))).toBe(value);
  });

  it("covers every CSS duration token", () => {
    const cssDurations = [...root.keys()].filter((name) => name.startsWith("dur-"));
    expect(cssDurations).toHaveLength(Object.keys(duration).length);
  });

  it("--stagger matches", () => {
    expect(seconds(root.get("stagger"))).toBe(stagger);
  });

  it("press scales match", () => {
    expect(Number(root.get("press-scale"))).toBe(pressScale.button);
    expect(Number(root.get("press-scale-row"))).toBe(pressScale.row);
  });

  it("the layout spring never bounces", () => {
    expect(spring.layout).toEqual({ type: "spring", duration: 0.35, bounce: 0 });
  });
});

describe("reduced motion", () => {
  it("presses don't scale", () => {
    expect(reduced.get("press-scale")).toBe("1");
    expect(reduced.get("press-scale-row")).toBe("1");
  });
});
