import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES, parsePreferences, serializePreferences } from "./preferences";

describe("preferences cookie", () => {
  it("starts on Tide, the system's scheme and the default reading type", () => {
    expect(parsePreferences(undefined)).toEqual({
      palette: "tide",
      scheme: "system",
      size: "md",
      width: "default",
      font: "sans",
      shortcuts: "on",
      sidebar: "full",
    });
  });

  it("reads a saved value", () => {
    expect(parsePreferences("moss.dark.lg.wide.serif.off.rail")).toEqual({
      palette: "moss",
      scheme: "dark",
      size: "lg",
      width: "wide",
      font: "serif",
      shortcuts: "off",
      sidebar: "rail",
    });
  });

  it("writes what it reads", () => {
    const saved = "dusk.light.sm.narrow.serif.off.rail";
    expect(serializePreferences(parsePreferences(saved))).toBe(saved);
  });

  it("falls back to the default for each part it doesn't know", () => {
    expect(parsePreferences('neon.dark."><script>.wide')).toEqual({
      ...DEFAULT_PREFERENCES,
      scheme: "dark",
      width: "wide",
    });
  });
});
