# 0001: BlogRSS visual system

Status: accepted (2026-12-15)

## Context

BlogRSS follows `docs/design/DESIGN-DIRECTIONS.md`, a portable direction written for Flowbit, an automation tool. It was almost black and white with one accent, defaulted to dark, used Flowbit's canvas as its signature, and had no rules against unnecessary re-renders. The owner wants BlogRSS to be clearly more colourful, with several palettes and the same spacing and type, and wants the shell (sidebar and its links) never to re-render on navigation (spec #1, plan "Design" section).

## Decision

We edit the portable direction in place rather than fork it. Spacing, type, radii, elevation, motion tokens and component anatomy stay as they are. The changes:

1. **Per-feed colour.** There are ten feed colours, with names fixed by `FEED_COLORS` in `packages/api-types`. Each has a light and a dark dot (at least 3:1 on every surface of every palette), tint and ink (at least 4.5:1 on its tint). The values are the same across palettes, and a feed's colour always sits beside its name.
2. **Five selectable palettes**, each complete in light and dark: Tide (the default, with a tinted base), Graphite, Paper, Moss and Dusk. Status colours are shared. Lines, hover fills and the scrim are derived from `--text-1` with `color-mix`. The palette and scheme are switched by `data-palette` and `data-color-scheme` on the root element.
3. **The colour anti-goals are rewritten:**
   - "No colour except where something is happening", "one accent" and "no rainbow of tinted icon tiles" become "colour always means something".
   - Glow and gloss stay banned.
   - "Monochrome with one accent" becomes an anti-goal.
4. **Reading defaults.** The scheme follows the system, with an override. Reader preferences set text size, line width and article font. A serif (Source Serif 4) is allowed only in the article body.
5. **Rendering and performance**, a new mandatory section:
   - a persistent shell
   - Server Components by default
   - React Compiler
   - fine-grained selectors, including Query `select`
   - react-scan in development
   - a Definition of Done item, checked by the profiler and an e2e test: navigation does not re-render the shell
6. **The signature is the river.** New posts arrive live in their feed's colour, with motion plus a text label ("3 new posts"), and they only move the list when the reader chooses to show them.
7. **`taste` (core skill) joins the required skills** for building judgement and the slop check. Its style skills are not used, because the direction is the visual system.

## Consequences

- The token contrast test (ticket #3) must cover every text tier, edge, accent, status colour and feed dot, tint and ink on every surface, in all five palettes and both schemes. The values in the direction were checked against these thresholds when they were chosen. The tightest are the light `green` feed dot (3.16:1 on `--bg-well`) and the light `--edge` on `--bg-well` (3.14:1).
- Adding a palette means adding every token in both schemes and passing that test. The neutrals' chroma must stay low, or the feed dots fall under 3:1.
- The feed colour values live only in the direction, and the names only in `packages/api-types` (checked against Go by `TestFeedColorsMatchTypeScript`).
- The shell rule constrains the app's architecture from the first ticket: layouts stay Server Components, and anything that changes in the shell is a leaf with its own selector.
