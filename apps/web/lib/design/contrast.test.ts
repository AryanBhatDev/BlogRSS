import { FEED_COLORS } from "@repo/api-types/feed-colors";
import { describe, expect, it } from "vitest";
import { type Declarations, declarationsFor, readStylesheet } from "./css-tokens";

// WCAG 2.x thresholds from DESIGN-DIRECTIONS.md section 3.4.5.
const TEXT = 4.5;
const NON_TEXT = 3;

const PALETTES = ["tide", "graphite", "paper", "moss", "dusk"] as const;
const SCHEMES = ["light", "dark"] as const;
type Scheme = (typeof SCHEMES)[number];

const SURFACES = ["bg-0", "bg-1", "bg-2", "bg-3", "bg-well"];
const PALETTE_TOKENS = [
  ...SURFACES,
  "edge",
  "text-1",
  "text-2",
  "text-3",
  "text-4",
  "accent",
  "accent-text",
  "accent-tint",
  "accent-solid",
  "primary",
  "on-primary",
  "primary-hover",
];

const css = readStylesheet();
const shared = declarationsFor(css, ":root");

function paletteDecls(palette: string): Declarations {
  const selector = `[data-palette="${palette}"]`;
  const own = declarationsFor(css, selector);
  if (own.size > 0) return own;
  return declarationsFor(css, `:root, ${selector}`);
}

function pick(decls: Declarations, token: string, scheme: Scheme): string {
  const value = decls.get(token);
  const match = value?.match(/^light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i);
  if (!match) throw new Error(`--${token} is not light-dark(#hex, #hex): ${value}`);
  return (scheme === "light" ? match[1] : match[2]) as string;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("contrast helper", () => {
  it("matches known WCAG ratios", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });
});

describe("palette switching", () => {
  it("Tide is the default on :root", () => {
    expect(declarationsFor(css, ':root, [data-palette="tide"]').size).toBeGreaterThan(0);
  });

  it.each(PALETTES)("%s defines every palette token", (palette) => {
    const decls = paletteDecls(palette);
    for (const token of PALETTE_TOKENS) {
      expect(decls.has(token), `--${token}`).toBe(true);
    }
  });
});

describe.each(PALETTES)("%s", (palette) => {
  const decls = paletteDecls(palette);

  describe.each(SCHEMES)("%s", (scheme) => {
    const color = (token: string) => pick(decls.has(token) ? decls : shared, token, scheme);

    const onSurfaces = (tokens: string[], min: number) =>
      tokens.flatMap((fg) => SURFACES.map((bg) => [fg, bg, min] as const));

    it.each([
      ...onSurfaces(["text-1", "text-2", "text-3", "accent-text"], TEXT),
      ...onSurfaces(["text-4", "edge", "accent", "success", "danger", "warning"], NON_TEXT),
      ...onSurfaces(
        FEED_COLORS.map((name) => `feed-${name}-dot`),
        NON_TEXT,
      ),
    ])("--%s on --%s reaches %s:1", (fg, bg, min) => {
      expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(min);
    });

    it.each([
      ...FEED_COLORS.map((name) => [`feed-${name}-ink`, `feed-${name}-tint`] as const),
      ["success-ink", "success-tint"] as const,
      ["danger-ink", "danger-tint"] as const,
      ["warning-ink", "warning-tint"] as const,
      ["on-primary", "primary"] as const,
      ["on-primary", "primary-hover"] as const,
      ["on-solid", "accent-solid"] as const,
      ["on-solid", "danger-solid"] as const,
    ])("--%s on --%s reaches 4.5:1", (fg, bg) => {
      expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(TEXT);
    });
  });
});
