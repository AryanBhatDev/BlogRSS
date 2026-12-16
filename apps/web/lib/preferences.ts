/**
 * The reader's preferences on this device: how the app looks, how articles
 * are set, whether single letters are shortcuts and whether the sidebar is
 * collapsed. One cookie holds them, so the right palette, scheme, type and
 * sidebar are on the page before its first paint (lib/preferences-script.ts)
 * and server components can read them too.
 * Safe to import anywhere; changing them is lib/preferences-browser.ts.
 */
export const OPTIONS = {
  palette: ["tide", "graphite", "paper", "moss", "dusk"],
  scheme: ["system", "light", "dark"],
  size: ["md", "sm", "lg"],
  width: ["default", "narrow", "wide"],
  font: ["sans", "serif"],
  shortcuts: ["on", "off"],
  sidebar: ["full", "rail"],
} as const;

export type Preferences = { [K in keyof typeof OPTIONS]: (typeof OPTIONS)[K][number] };

export const PREFERENCES_COOKIE = "blogrss_prefs";

/** The longest a browser keeps a cookie: 400 days. */
export const PREFERENCES_MAX_AGE = 400 * 24 * 60 * 60;

export const DEFAULT_PREFERENCES = parsePreferences(undefined);

/** A known option, or the preference's first one, its default. */
function known<T extends string>(options: readonly T[], value: string | undefined): T {
  return options.find((option) => option === value) ?? (options[0] as T);
}

/** Reads "moss.dark.lg.wide.serif.off.rail". New preferences go at the end. */
export function parsePreferences(saved: string | undefined): Preferences {
  const [palette, scheme, size, width, font, shortcuts, sidebar] = (saved ?? "").split(".");
  return {
    palette: known(OPTIONS.palette, palette),
    scheme: known(OPTIONS.scheme, scheme),
    size: known(OPTIONS.size, size),
    width: known(OPTIONS.width, width),
    font: known(OPTIONS.font, font),
    shortcuts: known(OPTIONS.shortcuts, shortcuts),
    sidebar: known(OPTIONS.sidebar, sidebar),
  };
}

export function serializePreferences(p: Preferences): string {
  return [p.palette, p.scheme, p.size, p.width, p.font, p.shortcuts, p.sidebar].join(".");
}

/** The attributes on <html> that the CSS (and a few components) read. */
export function preferenceAttributes(p: Preferences) {
  return {
    "data-palette": p.palette,
    // Absent means follow the system.
    "data-color-scheme": p.scheme === "system" ? undefined : p.scheme,
    "data-article-size": p.size,
    "data-article-width": p.width,
    "data-article-font": p.font,
    "data-shortcuts": p.shortcuts,
    "data-sidebar": p.sidebar,
  };
}
