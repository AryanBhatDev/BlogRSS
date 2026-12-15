# BlogRSS design direction

BlogRSS's own direction, as `DESIGN-DIRECTIONS.md` section 0 asks for. That document holds every token, value and component rule, and this one doesn't repeat them. It records what is specific to BlogRSS and where to find each part. Where the two disagree, fix whichever is wrong; neither silently wins. The visual system is recorded in `docs/adr/0001-visual-system.md`.

## Stance

BlogRSS is a calm, colourful place to read. The app is Linear-grade software in the reader's chosen palette, and colour always means something. The reading view gets out of the way: neutral ink, in the reader's own text size, line width and font.

References:

- **Linear:** the app's density, type weights, hairlines and rows.
- **Stripe:** marketing structure (built last, out of scope for spec #1).
- **A feed reader such as Reeder or NetNewsWire:** river density, the unread treatment and the reading view.

Surface modes: **Operate** (shell, river, settings, auth), **Read** (the reading view) and **Persuade** (the landing page, built later). See `DESIGN-DIRECTIONS.md` section 2.1.

## Colour

All values are in `DESIGN-DIRECTIONS.md` section 3.4.

- **Feed colour carries most of the colour.** The ten names (`red`, `orange`, `amber`, `lime`, `green`, `teal`, `cyan`, `blue`, `violet`, `pink`) come from `FEED_COLORS` in `packages/api-types`. The API assigns one to every new subscription and the reader can change it. Each name has a dot (at least 3:1 on every surface), a tint, and an ink (at least 4.5:1 on its tint) in both schemes. The values are the same in every palette, so a feed keeps its colour when the palette changes.
- **Five palettes:** Tide (the default, with a cool blue-green tinted base), Graphite (nearly neutral), Paper (warm), Moss (green) and Dusk (violet). Each defines its neutrals, text tiers, edge, accent and primary in light and dark. Status colours are shared.
- **The scheme follows the system**, with a manual override. Switch with `data-palette` and `data-color-scheme` on the root element, applied before first paint.
- The accent marks only focus and selection. BlogRSS has no upgrade moment, so the accent button variant isn't used.
- A feed's colour always sits beside its name or icon. It is never the only cue, and it never washes a row or the page.

## Type and reading

- The chrome uses Geist and Geist Mono on the unchanged app scale (`DESIGN-DIRECTIONS.md` section 3.3).
- Reader preferences, which persist on the device:
  - text size 16, 18 (default) or 20px
  - line width 60, 68 (default) or 76 characters, set in `em` so the column keeps its width while the font loads
  - article font sans (default) or serif (Source Serif 4)
- The serif appears only inside the article body.
- The reading view shows `fullContent` when present, else `content`, in a typographic container: images fit the width, and code blocks and tables scroll sideways in their own box.

## The signature: the river

All posts from the reader's feeds in one list, newest first, each row carrying its feed's dot and name. New posts found by polling never push the list down. They surface as a "3 new posts" pill with the arriving feeds' dots, also announced to screen readers. Choosing it inserts the rows with the arrival motion:

- a 220ms rise and fade
- the rows below move with a spring that doesn't bounce
- a 2px bar in the feed's colour on each new row, held for 1.2s and then faded

Under reduced motion it is a fade only. Unread rows use weight and a dot, not colour. Full rules: `DESIGN-DIRECTIONS.md` section 5.

## Screens (spec #1)

- **Shell:** sidebar (views, folders, subscriptions with unread counts and colour dots), header with breadcrumb and actions, and a content panel that scrolls inside a 100dvh window. On desktop the sidebar collapses to an icon rail, and under 768px it becomes a drawer.
- **River:** All, Unread, Saved, a feed, a folder and search. It loads more on scroll, shows 8 skeleton rows after 150ms, and has an empty state that teaches how to add a first blog.
- **Reading view:** title, feed chip (tint and ink), author, date, the article, "Load full article", "Open original", and attachments. Shortcuts: j/k for next and previous, s to save, m to toggle read.
- **Subscription settings:** rename and reset the title, pick a colour, choose a folder, unsubscribe (after a confirm dialog), last update and last fetch error, and "Fetching…" before the first fetch.
- **App settings:** appearance (palette, scheme), reading (preferences), OPML import and export, account.
- **Command palette:** Cmd+K or Ctrl+K, with no animation.
- **Auth:** login and register, with errors shown inline.

## Rendering and performance

These rules are mandatory, as in `DESIGN-DIRECTIONS.md` section 10:

- a persistent shell that never re-renders on navigation
- Server Components by default, with client leaves
- React Compiler on
- fine-grained Zustand selectors and TanStack Query `select`
- react-scan in development
- an e2e test that the sidebar isn't remounted or re-rendered

## Skills

Required: `emil-design-eng` for every design and interaction decision, and `taste` (core skill only) for building judgement and the AI-slop check. Also `impeccable`, `design-taste-frontend`, `animate`, `review-animations`, `break-ui`, `fix-layout-shift` and `mobile-native`, plus the animations.dev skills listed in each ticket. The taste style skills (`ink-taste`, `dew-taste`, `toplight-taste`, `chamfer-taste`) are not used, because `DESIGN-DIRECTIONS.md` is the visual system. Finish with the polish sequence in `DESIGN-DIRECTIONS.md` section 13, step 6.
