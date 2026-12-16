import { describe, expect, it } from "vitest";
import { parsePreferences, preferenceAttributes } from "./preferences";
import { PREFERENCES_SCRIPT } from "./preferences-script";

/** Runs the inline script against a stand-in document and returns <html>'s attributes. */
function run(cookie: string) {
  const attributes: Record<string, string> = { "data-color-scheme": "stale" };
  const document = {
    cookie,
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attributes[name] = value;
      },
      removeAttribute: (name: string) => {
        delete attributes[name];
      },
    },
  };
  new Function("document", PREFERENCES_SCRIPT)(document);
  return attributes;
}

/** What the server used to render into <html>, without the absent ones. */
function expected(saved: string | undefined) {
  return Object.fromEntries(
    Object.entries(preferenceAttributes(parsePreferences(saved))).filter(
      ([, v]) => v !== undefined,
    ),
  );
}

describe("the before-paint preferences script", () => {
  it.each([
    ["no cookie", "", undefined],
    [
      "a full cookie",
      "other=1; blogrss_prefs=moss.dark.lg.wide.serif.off.rail",
      "moss.dark.lg.wide.serif.off.rail",
    ],
    ["an older, shorter cookie", "blogrss_prefs=dusk.light", "dusk.light"],
    ["nonsense values", "blogrss_prefs=pink.x.<b>.", "pink.x.<b>."],
    ["a lookalike name", "xblogrss_prefs=moss.dark", undefined],
  ])("sets what the server would for %s", (_, cookie, saved) => {
    expect(run(cookie)).toEqual(expected(saved));
  });
});
