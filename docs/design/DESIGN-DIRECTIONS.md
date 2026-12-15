# Design directions

A portable design system and working method: Linear-grade app UI, Stripe-built marketing pages, and motion with design-engineer polish. It was extracted from Flowbit's redesign v2, which the owner approved. Drop this file into the root of any project and point the agent at it.

**Adapted for BlogRSS (December 2026).** Colour (per-feed colours and five palettes), reading defaults, the rendering rules and the signature (the river) replace Flowbit's. Spacing, type, radii, elevation, motion tokens and component anatomy are unchanged. BlogRSS's own direction is `docs/design/direction.md`, and the decision is recorded in `docs/adr/0001-visual-system.md`.

Sources it was distilled from (in the Flowbit repo): `docs/design/redesign-v2.md` (the full, measured direction), `docs/adr/0002-redesign-v2-visual-system.md`, `apps/webapp/app/globals.css` (the shipped tokens) and `apps/webapp/PRODUCT.md`.

---

## 0. Instructions for the agent (read first, every time)

You are building or changing UI in a project that uses this file. Before you design or write any UI code:

1. **Run the skill preflight (section 1).** Check that every **Required** skill is available to you (it's in your skill listing, or exists under `.claude/skills/<name>/SKILL.md` in the project or `~/.claude/skills/<name>/SKILL.md` for the user).
2. **If any required skill is missing, stop and ask the user.** Don't design without them, and don't substitute your own taste. Send one message, laid out like this:

   > I need these design skills before I start, and they aren't installed: `<missing names>`.
   > Run these from the project root, then tell me when they're done:
   >
   > ```
   > <the install commands from section 1 for just the missing ones>
   > ```

   If you're allowed to run shell commands and the user has already approved installing skills, you may run the install commands yourself instead, and then confirm they loaded.

3. **Read this whole file, then load the skills named for the task** (section 1.3 says which skill applies when). The skills supply the craft rules. This file supplies the direction, tokens and decisions, and **where the two disagree, this file wins**. The design skills sometimes ask for an interview, a hand-off or approval steps; skip those and use this file as the answers.
4. **Write the project's own direction doc** (`docs/design/direction.md`) before building screens (section 13, step 1). Adapt the references, palette accent and copy to the new product, and keep everything else in this file as the default.
5. **Finish with the polish sequence** (section 13, step 6), in order, fixing each pass's findings before starting the next.

---

## 1. Skill preflight

### 1.1 Required skills

| Skill                                  | What it's for                                                                                                                                                                         | Source                                                                                                                                                                                                                           | Install (run in the project root)                                                                                                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emil-design-eng`                      | Emil Kowalski's design-engineering judgement. Guides **every** design and interaction decision: press/hover states, popover origins, tooltip timing, transitions vs keyframes, polish | `emilkowalski/skills`                                                                                                                                                                                                            | `npx skills add emilkowalski/skills`                                                                                                                                                                                                                              |
| `taste`                                | Building judgement and the AI-slop check: subtract what earns nothing, spend colour only on meaning, copy that says what happens. **Core skill only**                                      | `keshav-exe/taste`                                                                                                                                                                                                               | `npx skills add keshav-exe/taste` (select only `taste`)                                                                                                                                                                                                           |
| `impeccable`                           | Design, critique, audit and polish of whole screens. Also ships a design hook that lints UI files for AI-looking patterns                                                             | not recorded in Flowbit's `skills-lock.json` (it was installed separately). Copy `.claude/skills/impeccable/` from the Flowbit repo, or install it from its upstream (believed to be `pbakaus/impeccable`; check before running) | `npx skills add pbakaus/impeccable` _(verify the source first)_, then run `/impeccable init`, which writes `PRODUCT.md` (the product brief the skill reads). In Flowbit its design hook runs from `.claude/settings.local.json`; accept the hook if it offers one |
| `design-taste-frontend` ("tasteskill") | Anti-slop frontend rules for marketing pages: one system, one section per screen, real product UI, honest copy, a finish gate                                                         | `Leonxlnx/taste-skill`                                                                                                                                                                                                           | `npx skills add Leonxlnx/taste-skill`                                                                                                                                                                                                                             |
| `animate`                              | Motion decisions: whether to animate, easing, duration, springs                                                                                                                       | `emilkowalski/skills`                                                                                                                                                                                                            | (same as `emil-design-eng`)                                                                                                                                                                                                                                       |
| `review-animations`                    | Reviews existing motion for timing, easing and craft                                                                                                                                  | `emilkowalski/skills`                                                                                                                                                                                                            | (same)                                                                                                                                                                                                                                                            |
| `break-ui`                             | Stress-tests a UI with worst-case data (long names, RTL, emoji, huge numbers, empty)                                                                                                  | `emilkowalski/skills`                                                                                                                                                                                                            | (same)                                                                                                                                                                                                                                                            |
| `fix-layout-shift`                     | Finds and fixes layout shift (CLS) on load and after interaction                                                                                                                      | `emilkowalski/skills`                                                                                                                                                                                                            | (same)                                                                                                                                                                                                                                                            |
| `mobile-native`                        | Makes the web app feel native on a phone (tap flash, 100vh, input zoom, hover stickiness, safe areas)                                                                                 | `emilkowalski/skills`                                                                                                                                                                                                            | (same)                                                                                                                                                                                                                                                            |

`npx skills add <owner/repo>` is the `skills` CLI from `vercel-labs/skills`. It writes `skills-lock.json` and installs into `.claude/skills/`. Installing a repo offers every skill in it; select at least the ones named here. Add `-g` to install for every project on the machine.

The taste style skills (`ink-taste`, `dew-taste`, `toplight-taste`, `chamfer-taste`) are **not used**. This file is the visual system, so answer `taste`'s "whose design system" question with this file. Where `taste` and this file disagree, this file wins.

### 1.2 Recommended skills (load when the task needs them)

| Skill                                                                     | When                                                                            | Source                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `motion-react`                                                            | Anything in Motion for React (`motion/react`): AnimatePresence, layout, springs | animations.dev skills (Emil Kowalski's _Animations on the Web_ course). On the owner's machine they're user-level in `~/.claude/skills/`, so they're already available in every project there. Elsewhere, copy that folder |
| `css-animations`                                                          | Pure CSS transitions, keyframes, clip-path                                      | animations.dev (as above)                                                                                                                                                                                                  |
| `scroll-animations`                                                       | Scroll reveals, sticky scrollytelling                                           | animations.dev (as above)                                                                                                                                                                                                  |
| `animation-accessibility`                                                 | Reduced-motion variants                                                         | animations.dev (as above)                                                                                                                                                                                                  |
| `animation-performance`                                                   | Janky motion, composite-only properties                                         | `emilkowalski/skills`                                                                                                                                                                                                      |
| `choreograph`                                                             | Several elements moving together (staggers, hero entrances)                     | `emilkowalski/skills`                                                                                                                                                                                                      |
| `interrupt-ui`                                                            | Animations that must stay interruptible                                         | `emilkowalski/skills`                                                                                                                                                                                                      |
| `gestures`                                                                | Drag, swipe, sheets                                                             | `emilkowalski/skills`                                                                                                                                                                                                      |
| `pick-ui-library`                                                         | Choosing the tool for a dropdown, dialog, toast or animation                    | `emilkowalski/skills`                                                                                                                                                                                                      |
| `find-animation-opportunities`, `improve-animations`, `remove-animations` | Motion audits                                                                   | `emilkowalski/skills`                                                                                                                                                                                                      |
| `apple-design`                                                            | Gesture-driven, physical UI                                                     | `emilkowalski/skills`                                                                                                                                                                                                      |
| `tdd`, `code-review`, `to-spec`, `to-tickets`, `implement-spec`           | The engineering process around the design work                                  | `npx skills add mattpocock/skills`                                                                                                                                                                                         |

### 1.3 Which skill applies when

| Moment                           | Skills                                                                                                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Writing the direction and tokens | `impeccable` (shape, document) + `design-taste-frontend` + this file                                                                                                               |
| Building any component or screen | `emil-design-eng` (always) + `taste` + `impeccable`                                                                                                                                        |
| Building the marketing page      | `design-taste-frontend` (kind: software) + `emil-design-eng` + `choreograph` / `scroll-animations`                                                                                 |
| Any motion                       | `animate` + `motion-react` or `css-animations` + `animation-accessibility`                                                                                                         |
| Final pass (in this order)       | `break-ui` → `fix-layout-shift` → `mobile-native` → `review-animations` → `emil-design-eng` → a `taste` slop check → an `impeccable` critique of every primary screen, then a dedicated **spacing sweep** |

---

## 2. Stance

**The product is a calm, colourful place to read.** The app is Linear-grade software: tinted neutral surfaces in the reader's chosen palette, faint hairlines, 13px type at weights 510/590, 28px nav rows, 32px controls, and **colour that always means something**. Every feed has its own colour, shown beside its name. One accent means "focused, selected". Status colours mean outcomes. The article itself is neutral ink in the reader's own type settings.

The marketing page is built the way Stripe builds pages: a visible grid (vertical rails at the content edges, hairlines between sections, small `+` ticks where they cross), two-tone headlines, and bento cells that each hold **a working fragment of the real product**. Like Linear, it puts the real app at full size in the first screen.

The product's core object is the brand. Use its visual language on the landing page, auth screen and empty states, so the product and its marketing read as one object. For BlogRSS that language is the feed dot and the river (section 5).

**References, and what each one is for:**

- **Linear** (linear.app, /features, /pricing): the app. Density, type weights, hairlines, rows, restraint.
- **Stripe** (stripe.com, docs.stripe.com): marketing structure and storytelling. Rails, hairlines, two-tone headings, bento, product-shot shadows, the docs "try it" split.
- **A domain reference.** For BlogRSS it's a feed reader (for example Reeder or NetNewsWire): river density, the unread treatment and the reading view. (Flowbit used n8n for canvas grammar.)

For a new product, keep Linear and Stripe and swap in a domain reference for the third (e.g. Figma for a design tool, Vercel for a deploy tool). Screenshot each reference at 1440 and 390 wide and **measure** them (padding, row heights, font sizes, colours) before writing tokens. Taste comes from measured numbers, not adjectives.

### 2.1 Surface modes

- **Operate** (app screens: shell, river, settings, auth): colour only with meaning, consistency over surprise, 120–250ms motion, no page-load choreography.
- **Read** (the reading view): neutral ink, the reader's own text size, line width and article font, and no motion beyond the page fade.
- **Persuade** (marketing `/`): the real product leads, there's one hero entrance and one or two "dealt moments", and every section is one or two screens tall.

### 2.2 Anti-goals (what made the rejected v1 look generic)

1. **The split-hero template** (copy left, a small product picture right). The hero stacks a headline over the **full-width live product**, at real size.
2. **A serif in the chrome.** Use one sans family for display and UI, plus its mono for data. A serif is allowed only in the article body, and only when the reader picks it.
3. **Dead air and cramped content at once.** Avoid `min-h-svh` heroes with little in them, huge section padding, and lists squeezed into a centred 1024px column. Lists span the full panel, and space goes _between_ groups, not around a narrow column.
4. **Colour without meaning.** No tinted squares behind icons and no decorative rainbow. Colour on screen names a feed, marks focus or selection, or reports an outcome. Feed colour appears as a dot, ring, bar or small tint chip beside the feed's name, never as a wash. Icons are 16px glyphs with no box, or a feed's own favicon.
5. **Glow as the expressive tool.** No glows anywhere. Focus and selection are 2px solid rings. Live activity is motion plus a text label (the river's arrivals), not a halo.
6. **Gloss on everything.** No inset white highlights or drop shadows on resting controls. Dark-mode elevation is a lighter surface plus a hairline, and shadows are only for things that float.
7. **A bootstrap-ish accent button.** Primary is the palette's `--primary` (near-white on dark, near-black on light). The accent never fills a button. BlogRSS has no upgrade moment, so the accent variant isn't used.
8. **A type scale without contrast.** Use a real ladder (13 → 15 → 17 → 20/24 → 32/48/72), and marketing body text is never under 15px.
9. **Template sections:** boxed pricing cards with green checks, split-screen login with floating cards, every H2 over an equal grid. Vary the compositions.
10. **Screenshots inside animations.** Explainer animations are drawn as vectors in the product's own visual language, large enough to read.
11. **Monochrome with one accent.** The near-black-and-white look with a single accent read as a developer tool, not a reader, and the owner asked for more colour. Use a tinted palette and the feed colours (section 3.4), within the rules above.

---

## 3. Tokens

Define every token as a CSS custom property in the global stylesheet and expose it to Tailwind 4 through `@theme`. **Utility names mirror the variable names** (`bg-bg-2`, `text-text-3`, `border-line-1`). Write colours as `light-dark(<light>, <dark>)` on `:root, [data-color-scheme]`, so any subtree can switch scheme with `data-color-scheme="light|dark"`. **Never use arbitrary values** (`text-[2rem]`, `rounded-[10px]`, raw hex in components). If no token fits, add one.

### 3.1 Spacing (4px base)

| Token         | px  | Typical use                                                       |
| ------------- | --- | ----------------------------------------------------------------- |
| `--space-0-5` | 2   | icon-to-text nudges, badge padding-y                              |
| `--space-1`   | 4   | tight inline gaps, menu inset                                     |
| `--space-1-5` | 6   | gaps between pills or tabs, row icon gap (Linear's most-used gap) |
| `--space-2`   | 8   | control inner gap, panel inset from the window edge               |
| `--space-3`   | 12  | control padding-x (sm), card inner gap                            |
| `--space-4`   | 16  | compact card padding, form field gap, phone gutter                |
| `--space-5`   | 20  | dialog padding                                                    |
| `--space-6`   | 24  | card padding, desktop gutter, list row and header padding-x       |
| `--space-8`   | 32  | bento grid gap, settings section gap                              |
| `--space-10`  | 40  | title block to content (app)                                      |
| `--space-12`  | 48  | heading to content (marketing, tablet)                            |
| `--space-16`  | 64  | heading to content (marketing, desktop)                           |
| `--space-24`  | 96  | section padding (tablet), hero bottom                             |
| `--space-32`  | 128 | section padding (desktop, Linear's value)                         |

Layout tokens:

| Token                                         | Value                                                 |
| --------------------------------------------- | ----------------------------------------------------- |
| `--container`                                 | 1248px max content width (marketing), plus the gutter |
| `--container-wide`                            | 1344px (the hero product frame)                       |
| `--container-text`                            | 640px (copy blocks, settings column)                  |
| `--gutter`                                    | 16px (<640), 24px (640–1279), 32px (≥1280)            |
| `--section-y`                                 | 72px (<768), 96px (768–1279), 128px (≥1280)           |
| `--header-h`                                  | 64px marketing (56 on phones), 48px app panel header  |
| `--sidebar-w` / `--rail-w`                    | 240px / 48px                                          |
| `--panel-inset`                               | 8px (window edge to the app content panel)            |
| `--control-sm` / `--control` / `--control-lg` | 28 / 32 / 40px                                        |
| `--row` / `--row-dense` / `--nav-row`         | 44 / 36 / 28px                                        |
| `--hit`                                       | 44px minimum touch target on coarse pointers          |

### 3.2 Spacing rules (the owner's emphasis: get these exactly right)

- **One gutter per breakpoint, used everywhere.** Page content, list rows, panel headers, the run log and the phone header all line up on the same left and right edges: 24px desktop panels, 16px on phones, and the `--gutter` on marketing. When two stacked parts don't share an edge, it's a bug.
- **Space goes between groups, not around content.** Tight inside a group (6–8px), generous between groups (24–40px). Never pad a narrow centred column to fill a wide screen; use full width with real columns instead.
- **More space above a heading than below it.** Marketing: 16px from heading to lead, 48/64px from heading block to content. App: 40px from title block to content.
- **Nested radius:** inner radius = outer radius − padding (a 12px menu with a 4px inset has 8px items; the 6px row spec is for denser rows).
- **Cards that sit side by side share one top edge** and one internal padding (20 app / 24 marketing). Never put a card inside a card; use hairline-divided sections inside one card.
- **Field rhythm:** label 6px above the control, description or error 6px below, 16px between fields.
- **Rows:** 44px tall (36 dense), padding-x 24 (16 on phones), 1px `--line-1` between rows, no vertical rules; cells separated by gaps only.
- **Touch:** controls keep their visual size, and a transparent `::before` grows the hit area to 44px on `(pointer: coarse)`. Grow only where the control is under 44px; a wide control must not widen the page.
- **Copy measures:** lead 560–640px, body 60–70ch, never wider than `--container-text` outside tables.
- **The scrolling container gets `scrollbar-gutter: stable`** so content never jumps sideways when it starts to scroll. In app shells the document itself never scrolls; the content panel does.

### 3.3 Type

**Families:** Geist (variable) for display and UI; Geist Mono for data, IDs, URLs, durations, code and eyebrows. No serif in the chrome. The only serif is the optional article face (Source Serif 4, variable), used only inside the article body (see Reading type below). Weights are variable values: **400 regular, 510 medium, 590 semibold; display 540–560; never 700.**

Use `font-variant-numeric: tabular-nums` on every number that changes or lines up (durations, counts, credits, prices, times). `-webkit-font-smoothing: antialiased` on dark surfaces only. Use `dir="auto"` on user-entered text such as names and titles.

App scale (fixed rem, no fluid sizes):

| Token            | Size / line | Weight    | Tracking | Use                                                       |
| ---------------- | ----------- | --------- | -------- | --------------------------------------------------------- |
| `--text-2xs`     | 11/16       | 510       | +0.01em  | kbd, tiny counts, minimap labels                          |
| `--text-xs`      | 12/16       | 400 / 510 | 0        | badges, tab labels, column headers, captions              |
| `--text-sm`      | 13/20       | 400 / 510 | −0.005em | **app base**: nav, rows, buttons, menu items, table cells |
| `--text-md`      | 14/20       | 400       | −0.006em | input text, form help, dialog body, toasts                |
| `--text-lg`      | 15/24       | 510       | −0.011em | list lead, card titles, large buttons                     |
| `--text-title`   | 20/28       | 590       | −0.012em | dialog, sheet and settings section titles                 |
| `--text-page`    | 24/32       | 590       | −0.015em | the rare in-page H1 (settings, empty states, auth)        |
| `--text-mono-xs` | 12/16 mono  | 400       | 0        | IDs, URLs, model IDs, durations                           |
| `--text-mono-sm` | 13/20 mono  | 400       | 0        | JSON viewer, code, webhook URLs                           |

Marketing scale:

| Token                                  | ≥1280      | 768–1279 | <768  | Weight | Tracking                        |
| -------------------------------------- | ---------- | -------- | ----- | ------ | ------------------------------- |
| `--text-hero`                          | 72/76      | 56/60    | 40/44 | 540    | −0.03em                         |
| `--text-d1`                            | 48/52      | 40/44    | 32/36 | 540    | −0.024em                        |
| `--text-d2` (two-tone H2)              | 32/40      | 28/36    | 24/32 | 540    | −0.016em                        |
| `--text-d3` (bento titles, plan names) | 24/32      | 22/30    | 20/28 | 560    | −0.012em                        |
| `--text-lead`                          | 18/28      | 17/28    | 17/26 | 400    | −0.006em                        |
| `--text-body-m`                        | 15/24      | 15/24    | 15/24 | 400    | −0.006em                        |
| `--text-eyebrow`                       | 13/20 mono | same     | same  | 400    | 0, not uppercase ("01 / Build") |

**Two-tone headline:** the lead phrase in `--text-1`, the continuation in `--text-3`, same size and weight, one element:
`<h2>Build it on a canvas. <span class="text-text-3">Drop a trigger, chain actions, and watch it run.</span></h2>`

In the app there are no separate in-page H1s on list screens; the breadcrumb is the title, as in Linear.

**Reading type (the article body only).** The reader sets three preferences, which persist on the device. They style only the article container in the reading view. The post's title and metadata above the article stay in the app's sans scale (title `--text-page`).

| Preference   | Options and tokens                                                                                     | Default |
| ------------ | ------------------------------------------------------------------------------------------------------ | ------- |
| Text size    | `--text-article-sm` 16/28, `--text-article-md` 18/30, `--text-article-lg` 20/32 (weight 400)           | md      |
| Line width   | `--measure-narrow` 39.8em, `--measure-default` 45.1em, `--measure-wide` 50.4em (60, 68 and 76 characters of Geist; `ch` would widen the column when the font arrives)                               | default |
| Article font | sans (Geist) or serif (Source Serif 4)                                                                 | sans    |

Inside the article, headings are sized in `em` from the body size (h2 1.33em, h3 1.17em, weight 590 sans, or 600 in the serif), code is Geist Mono at 0.875em on `--bg-well`, images and video are at most 100% wide with their aspect ratio reserved, and tables and code blocks scroll sideways in their own container. Links use `--accent-text` with an underline.

### 3.4 Colour

Strategy: **colour carries meaning, and there is a lot of meaning to carry.** BlogRSS is clearly colourful, but nothing is coloured for decoration:

- **Feed colour carries most of it.** Every subscription has one of ten colours, shown beside its name in the sidebar, the river and the reading view.
- **The palette sets the mood.** The reader picks one of five palettes. Each is a complete set of tinted neutrals plus one accent, and the default has a tinted base, not pure grey.
- **The accent** means focused or selected. **Status colours** mean outcomes.

The colour scheme follows the system (`prefers-color-scheme`) unless the reader overrides it. Light and dark are equals. Two attributes on the root element switch them: `data-palette="tide|graphite|paper|moss|dusk"` and `data-color-scheme="light|dark"` (absent means follow the system). Inside each `[data-palette]` block, write every colour as `light-dark(<light>, <dark>)`, so any subtree can still switch scheme with `data-color-scheme`.

#### 3.4.1 Palettes

Each palette defines every token below in both schemes. Values were picked in OKLCH (neutrals at a low chroma on the palette's hue) and are given here as sRGB hex. **Tide** is the default: a cool blue-green tint in both schemes, replacing Flowbit's near-black and white. **Graphite** is the nearly neutral choice for readers who want the least tint.

#### Tide (default)

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg-0` | `#ECF5FA` | `#081013` | window ground, sidebar |
| `--bg-1` | `#F9FCFE` | `#0D1519` | app content panel |
| `--bg-2` | `#FFFFFF` | `#131B1F` | cards, inputs, table header |
| `--bg-3` | `#FFFFFF` | `#1A2226` | popovers, menus, dialogs, toasts |
| `--bg-well` | `#E6F0F6` | `#1A2226` | wells, code, skeleton ground |
| `--edge` | `#7C888F` | `#6A777D` | 3:1 boundary of inputs, checkboxes, handles |
| `--text-1` | `#0E181C` | `#F2F6F8` | primary text, unread titles |
| `--text-2` | `#374247` | `#CED5D9` | secondary text, active nav |
| `--text-3` | `#576268` | `#929DA3` | metadata, placeholders, read titles |
| `--text-4` | `#7C868C` | `#6A757A` | disabled text and decorative icons only, never for reading |
| `--accent` | `#0575A2` | `#3FB1EA` | focus ring, selection, links, progress |
| `--accent-text` | `#03658E` | `#77C9F7` | link and accent text on surfaces |
| `--accent-tint` | `#DEF2FE` | `#162E3C` | selected row, selected nav |
| `--accent-solid` | `#046B96` | `#046B96` | the accent button variant (white text) |
| `--primary` | `#0E181C` | `#E3E9EC` | primary button fill |
| `--on-primary` | `#FFFFFF` | `#081013` | primary button text |
| `--primary-hover` | `#283237` | `#FAFCFD` | primary button hover |

#### Graphite

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg-0` | `#F2F3F6` | `#0D0E10` | window ground, sidebar |
| `--bg-1` | `#FBFCFD` | `#131416` | app content panel |
| `--bg-2` | `#FFFFFF` | `#18191C` | cards, inputs, table header |
| `--bg-3` | `#FFFFFF` | `#1F2023` | popovers, menus, dialogs, toasts |
| `--bg-well` | `#EDEEF1` | `#1F2023` | wells, code, skeleton ground |
| `--edge` | `#84868A` | `#737478` | 3:1 boundary of inputs, checkboxes, handles |
| `--text-1` | `#151619` | `#F4F5F6` | primary text, unread titles |
| `--text-2` | `#3E4043` | `#D3D4D6` | secondary text, active nav |
| `--text-3` | `#5F6064` | `#9A9B9F` | metadata, placeholders, read titles |
| `--text-4` | `#838588` | `#717376` | disabled text and decorative icons only, never for reading |
| `--accent` | `#2963D6` | `#72A3FE` | focus ring, selection, links, progress |
| `--accent-text` | `#1A53C5` | `#9BBEFF` | link and accent text on surfaces |
| `--accent-tint` | `#E6EFFF` | `#1D2B45` | selected row, selected nav |
| `--accent-solid` | `#2059CB` | `#2059CB` | the accent button variant (white text) |
| `--primary` | `#151619` | `#E7E8E9` | primary button fill |
| `--on-primary` | `#FFFFFF` | `#0D0E10` | primary button text |
| `--primary-hover` | `#2F3033` | `#FBFCFC` | primary button hover |

#### Paper

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg-0` | `#F8F2EB` | `#120D08` | window ground, sidebar |
| `--bg-1` | `#FDFBF9` | `#18130D` | app content panel |
| `--bg-2` | `#FFFFFF` | `#1D1912` | cards, inputs, table header |
| `--bg-3` | `#FFFFFF` | `#252019` | popovers, menus, dialogs, toasts |
| `--bg-well` | `#F4EDE5` | `#252019` | wells, code, skeleton ground |
| `--edge` | `#8D857A` | `#7B7369` | 3:1 boundary of inputs, checkboxes, handles |
| `--text-1` | `#1B150D` | `#F7F5F2` | primary text, unread titles |
| `--text-2` | `#453F36` | `#D8D3CD` | secondary text, active nav |
| `--text-3` | `#665F56` | `#A19A91` | metadata, placeholders, read titles |
| `--text-4` | `#8A847B` | `#797269` | disabled text and decorative icons only, never for reading |
| `--accent` | `#AC4A11` | `#E7885D` | focus ring, selection, links, progress |
| `--accent-text` | `#993D00` | `#F6A885` | link and accent text on surfaces |
| `--accent-tint` | `#FFE9E0` | `#3C251B` | selected row, selected nav |
| `--accent-solid` | `#A24100` | `#A24100` | the accent button variant (white text) |
| `--primary` | `#1B150D` | `#EBE7E3` | primary button fill |
| `--on-primary` | `#FFFFFF` | `#120D08` | primary button text |
| `--primary-hover` | `#352F27` | `#FDFBFA` | primary button hover |

#### Moss

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg-0` | `#EEF6EF` | `#0A100B` | window ground, sidebar |
| `--bg-1` | `#FAFDFA` | `#0F1610` | app content panel |
| `--bg-2` | `#FFFFFF` | `#151B16` | cards, inputs, table header |
| `--bg-3` | `#FFFFFF` | `#1C221D` | popovers, menus, dialogs, toasts |
| `--bg-well` | `#E9F1EA` | `#1C221D` | wells, code, skeleton ground |
| `--edge` | `#7F8980` | `#6D786F` | 3:1 boundary of inputs, checkboxes, handles |
| `--text-1` | `#111812` | `#F3F6F3` | primary text, unread titles |
| `--text-2` | `#3A423B` | `#D0D6D1` | secondary text, active nav |
| `--text-3` | `#5A635B` | `#959E96` | metadata, placeholders, read titles |
| `--text-4` | `#7F8780` | `#6D766E` | disabled text and decorative icons only, never for reading |
| `--accent` | `#048149` | `#60BB83` | focus ring, selection, links, progress |
| `--accent-text` | `#02703F` | `#8AD0A3` | link and accent text on surfaces |
| `--accent-tint` | `#E1F4E7` | `#1C3123` | selected row, selected nav |
| `--accent-solid` | `#057743` | `#057743` | the accent button variant (white text) |
| `--primary` | `#111812` | `#E5E9E5` | primary button fill |
| `--on-primary` | `#FFFFFF` | `#0A100B` | primary button text |
| `--primary-hover` | `#2A332C` | `#FBFCFB` | primary button hover |

#### Dusk

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg-0` | `#F5F2FC` | `#0F0D15` | window ground, sidebar |
| `--bg-1` | `#FCFBFF` | `#15121A` | app content panel |
| `--bg-2` | `#FFFFFF` | `#1B1820` | cards, inputs, table header |
| `--bg-3` | `#FFFFFF` | `#221F27` | popovers, menus, dialogs, toasts |
| `--bg-well` | `#F0ECF8` | `#221F27` | wells, code, skeleton ground |
| `--edge` | `#888491` | `#76727F` | 3:1 boundary of inputs, checkboxes, handles |
| `--text-1` | `#17141E` | `#F5F4F8` | primary text, unread titles |
| `--text-2` | `#413E49` | `#D5D3DB` | secondary text, active nav |
| `--text-3` | `#625E6A` | `#9D99A5` | metadata, placeholders, read titles |
| `--text-4` | `#86838E` | `#74717C` | disabled text and decorative icons only, never for reading |
| `--accent` | `#7552BF` | `#AC8FF8` | focus ring, selection, links, progress |
| `--accent-text` | `#6742AF` | `#C3AFFE` | link and accent text on surfaces |
| `--accent-tint` | `#EFECFE` | `#2D273F` | selected row, selected nav |
| `--accent-solid` | `#6D49B5` | `#6D49B5` | the accent button variant (white text) |
| `--primary` | `#17141E` | `#E8E7ED` | primary button fill |
| `--on-primary` | `#FFFFFF` | `#0F0D15` | primary button text |
| `--primary-hover` | `#322E39` | `#FCFBFD` | primary button hover |


#### 3.4.2 Tokens derived from the palette

Defined once with `color-mix`, so they follow whichever palette is active:

| Token                        | Light                                | Dark                                 | Role                                             |
| ---------------------------- | ------------------------------------ | ------------------------------------ | ------------------------------------------------ |
| `--bg-hover` / `--bg-active` | `--text-1` at 4% / 7%                | `--text-1` at 4% / 7%                | row and menu hover / pressed, active nav         |
| `--line-1`                   | `--text-1` at 7%                     | `--text-1` at 7%                     | hairlines between rows and sections, panel edges |
| `--line-2`                   | `--text-1` at 10%                    | `--text-1` at 11%                    | card, menu and input outlines                    |
| `--scrim`                    | `--text-1` at 32%                    | black 60%                            | behind dialogs and sheets                        |

For example: `--line-1: color-mix(in oklab, var(--text-1) 7%, transparent)`.

#### 3.4.3 Status colours (shared by every palette)


| Token | Light | Dark |
| --- | --- | --- |
| `--success` | `#048149` | `#59C886` |
| `--success-tint` | `#E0F5E6` | `#182F20` |
| `--success-ink` | `#036639` | `#59C886` |
| `--danger` | `#C9302D` | `#F5746D` |
| `--danger-tint` | `#FEE9E6` | `#3C201D` |
| `--danger-ink` | `#A92321` | `#F5746D` |
| `--danger-solid` | `#C9302D` | `#C9302D` |
| `--warning` | `#AE6700` | `#EDB755` |
| `--warning-tint` | `#FBECD9` | `#362913` |
| `--warning-ink` | `#894C06` | `#EDB755` |


#### 3.4.4 Feed colours

The ten names are fixed by `FEED_COLORS` in the generated API types package (`packages/api-types`, mirroring `feedColors` in `apps/api/colors.go`). The API gives every new subscription a colour from a stable hash, and the reader can change it. The values below are the same in every palette, so a feed keeps its colour when the reader switches palettes. Each name has three values per scheme:

- **dot:** the 8px dot or 2px ring beside the feed's name, the arrival bar in the river, and the colour swatch. It must reach **at least 3:1 against every surface (`--bg-0` to `--bg-well`) of every palette** in that scheme.
- **tint:** a small fill behind feed-coloured text, such as the feed chip in the reading view or a selected swatch. It is never a row, panel or page wash.
- **ink:** text on the tint. It must reach **at least 4.5:1 on its tint**.

The last two columns are the measured minimums for the values in the table.


| Name | Light dot | Light tint | Light ink | Dark dot | Dark tint | Dark ink | Lowest dot contrast (light / dark) | Ink on tint (light / dark) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `red` | `#D24C49` | `#FEE9E7` | `#823330` | `#F47B74` | `#41211E` | `#FEBFB9` | 3.71 / 6.10 | 7.31 / 9.15 |
| `orange` | `#C85D02` | `#FEEADF` | `#7E3A06` | `#EE8545` | `#3F2313` | `#FFC2A0` | 3.60 / 6.21 | 7.23 / 9.22 |
| `amber` | `#A87504` | `#FCECD5` | `#6A4903` | `#D79700` | `#39280A` | `#F2CA8D` | 3.47 / 6.39 | 7.05 / 9.18 |
| `lime` | `#659003` | `#E8F3DB` | `#3E5A04` | `#89B645` | `#243014` | `#C0DD9D` | 3.26 / 6.80 | 6.85 / 9.33 |
| `green` | `#059A46` | `#DFF6E2` | `#10602D` | `#53BE70` | `#17321E` | `#A7E2B2` | 3.16 / 6.89 | 6.74 / 9.37 |
| `teal` | `#0B9488` | `#D6F7F1` | `#065D55` | `#08BEAF` | `#02332F` | `#89E5D9` | 3.22 / 6.92 | 6.82 / 9.41 |
| `cyan` | `#0090A8` | `#D5F5FD` | `#005A6A` | `#0BB8D6` | `#02313B` | `#88E0F6` | 3.25 / 6.80 | 6.86 / 9.33 |
| `blue` | `#377EE3` | `#E5EFFE` | `#264F8B` | `#68A5FF` | `#1B2C44` | `#B6D3FE` | 3.44 / 6.47 | 7.04 / 9.22 |
| `violet` | `#8A66D9` | `#EFECFE` | `#554185` | `#AC8FF8` | `#2D2642` | `#D4C8FE` | 3.62 / 6.18 | 7.30 / 9.19 |
| `pink` | `#C74C8E` | `#FFE7F1` | `#7A3258` | `#E97AB2` | `#3E202F` | `#FEBAD9` | 3.72 / 6.07 | 7.40 / 9.12 |


#### 3.4.5 Rules

- **Colour always means something.** Feed colour names a feed, the accent marks focus or selection, and status colours report outcomes. Article content and body text stay neutral ink.
- **A feed's colour always sits beside its name or icon,** never on its own, so colour-blind readers lose nothing.
- **Text on a tint always uses `*-ink`.** In dark mode the status ink equals the base colour, but it is defined in both schemes.
- **Contrast is enforced by a test** against the token values, in every palette and both schemes:
  - `--text-1`, `--text-2`, `--text-3` and `--accent-text` reach at least 4.5:1 on `--bg-0` to `--bg-well`.
  - `--text-4`, `--edge`, `--accent`, the status base colours and every feed dot reach at least 3:1 on the same surfaces.
  - Every `*-ink` reaches at least 4.5:1 on its tint, and `--on-primary` reaches at least 4.5:1 on `--primary` and `--primary-hover`.
  - White reaches at least 4.5:1 on `--accent-solid` and `--danger-solid`.
- **A new palette is complete or it doesn't ship:** every token in both schemes, passing the contrast test, with all ten feed dots still at 3:1 on its surfaces. Keep the neutrals' chroma low (OKLCH chroma around 0.02 at most), or the feed colours lose their surface.
- No gradients, glows or tinted page washes beyond the palette's own neutrals.

### 3.5 Radii

| Token           | px   | Use                                                                |
| --------------- | ---- | ------------------------------------------------------------------ |
| `--radius-xs`   | 4    | kbd, inline code, checkbox, skeleton bars                          |
| `--radius-sm`   | 6    | nav rows, menu items, row hover, segmented items, badges, tooltips |
| `--radius-md`   | 8    | app buttons, inputs, selects, icon buttons, toolbars               |
| `--radius-lg`   | 12   | cards, popovers, menus, the app content panel, toasts              |
| `--radius-xl`   | 16   | dialogs, sheets, bento cells, tiles                                |
| `--radius-2xl`  | 20   | marketing product frames                                           |
| `--radius-full` | 9999 | marketing CTAs, pills, status dots, avatars                        |

### 3.6 Borders, hairlines and elevation

- Every border is 1px. `--line-1` divides; `--line-2` outlines shapes; `--edge` is the 3:1 outline of interactive boundaries (input, checkbox, switch off, radio).
- In dark mode, prefer `box-shadow: inset 0 0 0 1px var(--line-2)` for cards and frames (no layout cost, crisp at fractional zoom). Use real borders on inputs, because they change colour.
- **Marketing rails:** vertical 1px `--line-1` lines at the container edges, running the full page height from under the header to the footer. Horizontal section dividers run between the rails only, and a 5×5px `+` tick in `--text-4` marks each crossing. This is the only ornament on the page.
- **No glow and no gloss.** Shadows only on floating layers:

| Token                                      | Dark                                                                                                                             | Light                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `--elev-1` (card)                          | `inset 0 0 0 1px var(--line-2)`                                                                                                  | `0 0 0 1px var(--line-2), 0 1px 2px rgba(11,13,18,.04)`                                                |
| `--elev-2` (popover, menu, tooltip, toast) | `inset 0 0 0 1px rgba(255,255,255,.08), 0 2px 6px rgba(0,0,0,.35), 0 12px 32px -8px rgba(0,0,0,.6)`                              | `0 0 0 1px rgba(11,13,18,.08), 0 2px 6px rgba(50,50,93,.08), 0 16px 32px -8px rgba(50,50,93,.16)`      |
| `--elev-3` (dialog, sheet, Cmd+K)          | `inset 0 0 0 1px rgba(255,255,255,.08), 0 24px 64px -12px rgba(0,0,0,.7), 0 8px 16px -8px rgba(0,0,0,.5)`                        | `0 0 0 1px rgba(11,13,18,.08), 0 30px 60px -12px rgba(50,50,93,.25), 0 18px 36px -18px rgba(0,0,0,.3)` |
| `--elev-frame` (marketing product frame)   | `inset 0 0 0 1px var(--line-2), 0 24px 80px -16px rgba(0,0,0,.8)`                                                                | `--elev-3`                                                                                             |
| secondary button (dark only)               | `inset 0 0 0 1px rgba(255,255,255,.06), inset 0 1px 0 rgba(255,255,255,.04), 0 0 0 1px rgba(0,0,0,.6), 0 2px 4px rgba(0,0,0,.2)` | a 1px `--line-2` border                                                                                |

z-index tokens: `--z-raised 10`, `--z-sticky 20`, `--z-header 30`, `--z-overlay 40`, `--z-toast 50`.

### 3.7 Motion tokens

| Token           | Value                             | Use                                                                      |
| --------------- | --------------------------------- | ------------------------------------------------------------------------ |
| `--ease-out`    | `cubic-bezier(0.23, 1, 0.32, 1)`  | every enter, every answer to the pointer, popovers, dialogs              |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | things travelling on screen (indicators, packets, layout moves)          |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)`  | sheets, side panels, mobile nav                                          |
| `--ease-hover`  | `ease`                            | colour and background hovers                                             |
| `--dur-instant` | 0ms                               | anything opened by keyboard (Cmd+K, shortcuts, keyboard menu navigation) |
| `--dur-hover`   | 120ms                             | colour, background and border hovers                                     |
| `--dur-press`   | 140ms                             | `:active` scale                                                          |
| `--dur-exit`    | 140ms                             | popover, menu and tooltip exit                                           |
| `--dur-pop`     | 180ms                             | popover, menu, select and tooltip enter                                  |
| `--dur-enter`   | 220ms                             | dialog enter, inline reveals, row insert                                 |
| `--dur-dialog-exit` | 160ms                         | dialog exit                                                              |
| `--dur-sheet`   | 320ms (exit 220)                  | sheets and side panels                                                   |
| `--dur-toast`   | 400ms `ease`                      | toasts                                                                   |
| `--dur-success` | 1200ms                            | how long a button holds its success tick                                 |
| `--dur-reveal`  | 600ms                             | marketing entrance only                                                  |
| `--stagger`     | 40ms                              | marketing hero only, never in app lists                                  |
| `--press-scale` | 0.97 buttons, 0.98 cards and rows |                                                                          |

Mirror these in a TypeScript module (`lib/design/motion.ts`: `ease.out = [0.23,1,0.32,1]`, `ease.inOut = [0.77,0,0.175,1]`, `ease.drawer = [0.32,0.72,0,1]`, `spring.layout = { type: "spring", duration: 0.35, bounce: 0 }`) with a test that checks the CSS and JS values match. Wrap the app in `<MotionConfig reducedMotion="user">`.

---

## 4. Component anatomy

Get behaviour (focus management, keyboard, ARIA) from a headless library; own every visual. Every interactive part has these states: default, hover (only inside `@media (hover:hover) and (pointer:fine)`), focus-visible, active, disabled, pending, error.

**Focus ring everywhere:** `outline: 2px solid var(--accent); outline-offset: 2px;` with no glow. Inputs use the ring at offset 0 plus an `--accent` border.

### 4.1 Button

| Size               | Height              | Padding-x | Font      | Icon | Gap | Radius (app / marketing) |
| ------------------ | ------------------- | --------- | --------- | ---- | --- | ------------------------ |
| `sm`               | 28                  | 10        | 12/16 510 | 14   | 6   | 6 / full                 |
| `md` (app default) | 32                  | 12        | 13/20 510 | 16   | 6   | 8 / full                 |
| `lg`               | 40                  | 16        | 15/24 510 | 16   | 8   | 8 / full (marketing CTA) |
| icon-only          | 28 / 32 / 40 square | 0         | —         | 16   | —   | 8 (6 at 28)              |

Variants: **primary** (`--primary` fill, `--on-primary` text), **secondary** (dark: white 5% plus the secondary shadow; light: white plus a `--line-2` border), **ghost** (transparent, `--text-2` → `--bg-hover`), **danger** (`--danger-solid`), **accent** (`--accent-solid`, the single upgrade moment only), **link** (`--accent-text`, underline on hover). Press: scale 0.97 and a darker fill (with reduced motion, only the fill). Disabled: opacity 0.5, `cursor: not-allowed`. Transition only `background-color, color, box-shadow` (120ms `ease`) and `scale` (140ms `--ease-out`). **Never `transition: all`.**

**One feedback language for every async action: idle → pending → success → idle.**

1. Pending: the label stays in place to keep the width, at opacity 0 with `blur(2px)`. A 14px spinner fades in centred over 120ms. Further presses are ignored.
2. Success: the spinner cross-fades to a check whose stroke draws in over 220ms. It holds for 1200ms, then cross-fades back to the label over 160ms. When success leaves the page (log in, create account), the tick holds only until it has drawn (450ms) and the next page opens: holding a reader for 1200ms on a page they are leaving would only delay them.
3. Error: back to the label at once, and the error shows **inline next to the control** (no shake, no toast).
4. Reduced motion: opacity cross-fades only, and the spinner becomes a static ¾ arc that pulses.

### 4.2 Inputs and fields

- Heights 32 (default), 28 (dense or toolbar), 40 (auth, marketing). Text 14/20, placeholder `--text-3`, radius 8.
- Dark: `--bg-2` fill and a `--line-2` border, `--edge` on hover, and on focus an `--accent` border plus the ring. Light: white fill with an `--edge` border.
- Invalid: `--danger` border, with the message under the field in `--danger-ink` and a 12px icon. The message replaces the description.
- Field: label 13/20 510 `--text-2`, 6px above. Description 12/16 `--text-3`, 6px below. 16px between fields. Mark optional fields "(optional)" instead of marking required ones.
- Checkbox 16px with radius 4 and the check drawn over 140ms. Switch 32×18 with a 14px thumb, moving over 160ms `--ease-out`.
- Copyable field: a read-only mono input with a 28px ghost copy button inside it. The icon swaps to a check for 1200ms.
- On touch devices, inputs use `font-size: max(1rem, 1em)` so iOS doesn't zoom into them.

### 4.3 Menus, popovers, tooltips

- Menu: `--bg-3`, radius 12, `--elev-2`, padding 4, min-width 200. Items 32px (28 dense), radius 6, 13px, a 16px `--text-3` icon, shortcut hints right-aligned in `--text-3`. Highlighted items get `--bg-active`. Destructive items use `--danger-ink`. Separators are 1px `--line-1`.
- Popover: padding 12 (16 for forms), max-width 360. Tooltip: radius 6, padding 4×8, 12px 510. 500ms delay on first hover, then instant within the group.
- Motion: enter with opacity 0→1 and scale .96→1 over 180ms `--ease-out`, **from the trigger's transform-origin**. Exit over 140ms. Menus and popovers opened by keyboard fade only (100ms). These are transitions, not keyframes: one closed while opening turns round from where it is, and one reopened while closing carries on.

### 4.4 Dialogs and sheets

- Dialog widths are 400 (confirm), 520 (form) and 720 (form with help). `--bg-3`, radius 16, `--elev-3`. It sits at **`top: 14vh`, not dead centre**.
- Layout: title 20/28 590, description 14/20 `--text-3`, padding 20, actions right-aligned (secondary then primary). On phones, actions go full width and stack with primary on top.
- A confirm dialog's title states the action, its description states the consequence, and the button is the verb ("Delete workflow").
- Motion: enter from opacity 0, scale .97 and translateY 4px over 220ms. Exit over 160ms, and the page behind can be clicked as soon as it starts. Opened by keyboard, it fades only (100ms).
- Sheets dock on the right (400–480px) with a 48px header and a sticky 56px footer. They slide over 320ms on `--ease-drawer`. Panels used constantly don't animate when switching content, only on first open and on close.
- Phone bottom sheet: radius 16 16 0 0, a 36×4 handle, max-height 88dvh.

### 4.5 Tabs and segmented controls

- Underline tabs: 40px tall, 24px between tabs, 13/20 510. The indicator is a 2px `--text-1` line (**not accent**; accent is for live state) that moves over 240ms `--ease-in-out`.
- Pill filters: 28px, radius full, 12px 510, an inset hairline at rest, `--bg-active` when selected, counts in `--text-3`.
- Segmented control: 32px group, radius 8, padding 2. Items 26px, with the selected one on `--bg-3` plus `--elev-1`.

### 4.6 Lists and tables (Linear rows, not cards)

- Rows span the **full panel width**: 44px (36 dense), padding-x 24.
- Row anatomy, in order: a 16px glyph or brand icon (no box), the title 13/20 510 (truncated, with a tooltip when truncated), secondary cells in `--text-3`, right-aligned tabular mono cells, then the trailing actions.
- Hover: `--bg-hover`. A trailing `⋯` button shows on hover or focus, and is always visible on touch.
- Selected row: `--accent-tint` plus a 2px accent bar on the leading edge, drawn with an inset shadow.
- The whole row is a link (`::after` overlay), and actions sit above it.
- Column headers are 32px, sticky, 12px 510 `--text-3`. Day group headers are 32px and sticky.
- Delete: the row collapses with a bounce-free spring and fades over 140ms. The collapse animates `height` to 0: it is the one exit allowed to change a layout property (see 7.7), because the rows below must close the gap and only the row's own height can do that without moving them by hand. Under reduced motion the row only fades. **Rows never animate in on page load.**
- Pagination: a 48px bar with "1–25 of 312" on the left and small prev/next buttons on the right.

### 4.7 Cards, badges, status

- Cards are rare. `--bg-2`, `--elev-1`, radius 12, padding 20 (24 on marketing), title 15/24 510. A linked card lifts 2px on hover over 180ms.
- Neutral badge: 20px, radius 6, 12px 510, `--bg-active`.
- Status pill: 20px, radius full, a 6px dot plus a label. Running uses the accent tint and a pulsing dot. Succeeded, failed and queued use their tint, base and ink colours, and queued has a hollow dot.
- Status glyph (16px): queued is a dashed circle, running a rotating 270° arc, succeeded a filled circle with a check, failed a filled circle with "!". **Status is never colour alone:** always pair it with a label or an `aria-label`.
- Kbd: 20px, radius 4, 11px 510 in the sans face (not mono), `--bg-active`, with an inset bottom hairline.

### 4.8 Toasts, empty states, skeletons

- **Toasts** are for background events only (a run finished, a webhook received, undo); form results stay inline. Bottom-right, 356px, `--bg-3`, radius 12, an icon (no coloured bars), 4s (errors 8s), paused on hover and when the tab is hidden. Enter over 400ms `ease`, and swipe to dismiss.
- **Empty states teach.** A centred column (max 400, 96px from the top) with a small illustration drawn in code from the product's own visual language, a title 15/24 510, a body 13/20 `--text-3` of at most 2 lines, and one primary action.
- **Skeletons** match the real layout exactly (same row height and columns), so nothing shifts. Bars have radius 4 on `--bg-active`, with a 1.4s shimmer that's paused under reduced motion. Show them only after 150ms, and render 8 list rows.

### 4.9 App shell and Cmd+K

```
┌ window, bg-0 ──────────────────────────────────────────────────────────┐
│ sidebar 240 (bg-0) │ 8px │ content panel (bg-1, radius 12, line-1) │ 8 │
│  workspace row 48  │     │  header 48: breadcrumb ────── actions    │   │
│  Search ⌘K 32      │     │  page content (full width, scrolls here) │   │
│  nav rows 28       │     │                                          │   │
│  plan + usage      │     │                                          │   │
│  user row 40       │     │                                          │   │
└────────────────────┴─────┴──────────────────────────────────────────┴───┘
```

- The window is 100dvh with **no document scroll**. The panel scrolls inside, with `scrollbar-gutter: stable`.
- Nav rows: 28px, radius 6, 13px (510 and `--text-1` when active, 400 and `--text-2` when idle), with a 2px gap between rows.
- Panel header: 48px, with the breadcrumb on the left (parents `--text-3`, current page `--text-1`) and page actions on the right.
- From 768px up, the header keeps the scrollbar's width free on the right, so its actions line up with the rows below. On phones its actions are plain icons, like the menu and search beside them.
- The sidebar collapses to a 48px icon rail over 220ms (its `width` is the one layout property that transitions here; at once from the keyboard). Under 1024px the panel goes full bleed. Under 768px the sidebar becomes a left drawer opened from the header.
- The rail shows search, All, Unread (with a dot when there is something new), Saved and Settings, each named by a tooltip. Feeds and folders wait in the full sidebar: in 48px a feed would be a colour with no name.
- The drawer is the sidebar's own element moved by CSS, never a second copy, so opening it renders nothing. It is 288px, at least 56px short of the screen, follows the finger to the left, and closes on a flick or past 40%.
- Page changes don't animate. Readers change page far more than 100 times a day, often with j and k, and a fade would only delay the text (section 7, rule 1).
- Unread carries the total of unread posts. All shows no number, because it would be the same one.
- **Cmd+K**: 640 wide at `top: 16vh`, a 52px input row, 40px items, matched characters in 590, and a keyboard-hint footer. **No animation at all**, because it's opened by keyboard dozens of times a day.

---

## 5. The signature: the river

Every product needs one visual idea that belongs to it, and it shows the product's core activity live, with motion **and** a text label, never colour alone. (Flowbit's was the run made visible on its canvas.) BlogRSS's is **the river**: every post from the reader's feeds in one list, newest first, each carrying its feed's colour, with new posts arriving live.

- **River rows** extend the row anatomy in section 4.6. They span the full panel width with a minimum height of 64px, padding 12 × 24 (16 on phones) and a 1px `--line-1` between rows.
  - Line 1 is the title, 13/20.
  - Line 2 is 12/16 `--text-3`: the feed's 8px dot and its name, then the author and a one-line summary.
  - On the right, the time in `--text-mono-xs` with tabular numbers.
  - A thumbnail sits at the trailing edge when there is one: 40×40, radius 6, with its box reserved so nothing shifts when the image loads.
  - A post without a title (a micro post) shows its summary in place of the title, clamped to two lines.
- **Unread is not colour alone.** An unread row has its title at weight 510 in `--text-1`, plus a 6px filled dot in `--text-2` at the leading edge. A read row has its title at 400 in `--text-3`, with no dot. Weight changes with read state only, never on hover or selection.
- **New posts never move content under the reader's eyes.** Polling finds them but doesn't insert them. Instead, a "3 new posts" pill appears, sticky at the top of the river:
  - 28px tall, radius full, `--bg-3` with `--elev-2`, label 12/16 510.
  - Up to three feed dots of the arriving posts sit before the label.
  - It enters with opacity and translateY(−4px) over 180ms `--ease-out`.
  - The same text is announced through a polite live region.
  - The river only changes when the reader chooses the pill: it scrolls to the top and inserts the new posts.
- **The arrival motion** is the app's one moment of delight. Each new row:
  - enters with opacity 0 → 1 and translateY(−8px) → 0 over 220ms `--ease-out`, while the rows below move down with `spring.layout` (bounce 0). They move together, or not at all: if the new posts push them further than half the panel's height, they are in their new places at once, because sliding that far they would streak across the new rows
  - shows a 2px bar in its feed's dot colour on the leading edge, holds it for 1200ms (`--dur-success`), then fades it out over 400ms
  - enters at the same moment as the other new rows, with no stagger
  - Only the first 10 new rows animate; any more simply appear.
- **Reduced motion:** no translate and no layout spring. New rows fade in over 220ms, and the feed bar appears without motion and then fades.
- **Composite-only:** the row moves only through `transform` and `opacity`. The feed bar is an inset shadow on a pseudo-element, and only its opacity animates.
- **Use the feed dot language beyond the river:** in empty states and on the auth screen, draw illustrations as feed dots and lines in code, so the product and its first screens read as one object.

## 6. Marketing page blueprint

Mode: Persuade (`design-taste-frontend`, kind _software_). Follows the system colour scheme. One section per screen, each one or two screens tall at 1440×900. Equal left and right content edges on the rails.

- **Header:** 64px (56 on phones), sticky, `color-mix(in oklab, var(--bg-0) 80%, transparent)` with `backdrop-filter: blur(20px)`. A bottom hairline appears only after 8px of scroll. Links are 13px `--text-3`, turning `--text-1` on hover. The CTAs are a ghost "Log in" pill and a primary "Start free" pill, both 32px. On phones, a full-screen menu with 56px rows.
- **Section anatomy:** `padding: var(--section-y) 0`, then a mono eyebrow ("01 / Build"), 16px, the two-tone H2, 16px, an optional lead (`--text-3`, max 560px), then 64px (48 tablet, 40 phone) to the content.
- **The section sequence that worked:**
  1. **Hero:** a left-aligned H1 (max 760px), lead, two 40px pill CTAs and one hard fact line. Then a **full-width product frame** (1344px, radius 20, `--elev-frame`) running the **real app components** on a scripted loop of about 9s. The loop pauses on hover, off-screen and in hidden tabs, and has a pause button. On phones, design a portrait frame rather than shrinking the desktop one. The hero has one entrance on load: text and frame fade and rise 12px with 60/120/200ms delays over 600ms. Under reduced motion, show the finished state.
  2. **"Works with" band:** real logos, monochrome at rest and full colour on hover. Say "Works with", never "Trusted by", unless there really are customers.
  3. **How it works:** a light "lab" band (switch the section to light tokens), with a sticky step list on the left and large explainer scenes on the right. Scenes are vector animations (Rive) or code, never screenshots. They lazy-load near the viewport and show posters under reduced motion or on failure.
  4. **Bento:** a 3×2 grid with 32px gaps. Cells are radius 16, padding 24, with two-tone titles at the bottom-left. **Each cell holds a working fragment of the real product** with a 2.5–4s loop that pauses off-screen.
  5. **"Inspect any…" split** (Stripe docs style): a list on the left and a detail or JSON panel on the right. It autoplays until the visitor interacts, then stops.
  6. **Pricing:** hairline columns with no boxes, plus a compact comparison table. Real figures only.
  7. **FAQ:** two columns, with the heading on the left third and an accordion on the right two thirds (56px rows, chevron rotates over 200ms).
  8. **Final CTA:** the only centred section, on the product's ground pattern, with one line drawing itself in once (the page's second dealt moment).
  9. **Footer:** a top hairline, the mark and a one-liner, link columns and a small legal line.
- **Motion budget:** everything is code-built with real components (CSS and Motion), except the one explainer, which may be Rive. No Rive in the hero. No scroll-jacking or scroll-scrubbing.
- **Copy rules:**
  - Headings name things, and buttons are a verb plus an object.
  - One hard fact on the first screen.
  - **No invented numbers, customers or testimonials.**
  - No slop words ("seamless", "powerful", "unlock", "supercharge", "elevate").
  - No "X. No Y." or "Not X. Y." aphorisms (the `impeccable` hook flags them).
  - Spelling stays consistent throughout.
- **Explainer animations (Rive):** desktop 1600×900 and phone 900×1200 artboards, drawn as vectors in the product's own visual language. The smallest text is 26px on desktop and 34px on phone, so it stays legible when scaled down. Control them through a view model (`play`, `hover`, `reduced`, `dark`). A runtime export only contains the main artboard plus artboards marked as components, so mark every other artboard as a component.

---

## 7. Motion principles

1. **Motion follows frequency.**
   - Things used 100+ times a day don't animate: Cmd+K, shortcuts, keyboard navigation, switching items in a docked panel.
   - Things used tens of times a day get 120–180ms colour or opacity changes only.
   - Occasional things (dialogs, sheets, toasts) get their standard motion.
   - Rare moments may delight.
2. **Motion means state.** In the app it only says: this is running, this finished, this appeared, this left, this was pressed. On marketing, motion explains.
3. **Easing:** ease-out for anything the user caused, ease-in-out for anything travelling, linear for anything continuous. **Never ease-in.** Use the custom curves, and the CSS keywords only for hovers and toasts.
4. **Fast in, faster out:** popovers 180/140ms, dialogs 220/160ms, sheets 320/220ms.
5. **Interruptible by default.** Use CSS transitions, not keyframes, for anything that can be retriggered. Springs always have `bounce: 0`.
6. **Origin-aware.** Popovers scale from their trigger and dialogs from the centre. **Nothing animates from `scale(0)`**.
7. **Composite only:** `transform`, `opacity`, `clip-path`, and `blur()` up to 2px. Layout properties change only through Motion's `layout` where the content needs it. The one exception is a deleted list row collapsing its height (4.6); it runs once per delete, never in a loop or on scroll.
8. **Two variants of everything.** Under `prefers-reduced-motion`: no translate, scale, sweeps, packets or loops. Opacity and colour changes stay, and loops show their end state.
9. **No page-load choreography in the app.** Only the marketing hero has an entrance.
10. **Hover only where hover exists:** every hover effect sits inside `@media (hover:hover) and (pointer:fine)`.

---

## 8. Mobile, accessibility and robustness

- **WCAG 2.2 AA** in both themes. Every control is reachable by keyboard, with visible focus rings.
- An **axe check in the e2e suite** for every primary screen at **1440 and 390 wide, in both themes**.
- **Touch:**
  - 44px hit areas via `::before`, without widening the page.
  - `-webkit-tap-highlight-color: transparent` and `-webkit-text-size-adjust: 100%`.
  - `user-select: none` on labels and buttons.
  - 16px inputs on coarse pointers.
  - A `theme-color` meta per scheme, read from the same token as `--bg-0`. Don't copy the hex.
  - `100dvh`, never `100vh`.
- Safe areas (`viewport-fit=cover`) only together with real safe-area padding, checked on a real device.
- **No layout shift.** Skeletons match the real layout, media and explainers reserve their aspect ratio, fonts have metric-matched fallbacks, and numbers are tabular. CLS should be at most 0.01 on every route at both widths.
- **Before hydration:** buttons may ignore clicks for **at most about 2s**, then work even if JS never arrives. Never leave controls dead forever.
- **Worst-case data:** long names, unbreakable emails, one-letter names, RTL text (`dir="auto"`), emoji, huge counts and durations ("192m 04s"), zero items and missing fields. Truncated text gets a tooltip. Cap user-entered lengths.
- **A gallery page** (`/gallery`) shows every primitive in every state, with a "worst case" data toggle.

---

## 9. Implementation conventions

- Tokens live in the global stylesheet as CSS variables, with `light-dark()` and `@theme`, and utilities named after the variables. No arbitrary values or raw hex in components.
- One component per file. Feature folders, with shared visual primitives in `components/kit/`. Features don't import each other's private `lib/` or `store/`.
- Client state in **Zustand**, with selectors fine enough that a live item doesn't re-render the whole view. Server data in **TanStack Query**.
- **Motion for React** (`motion/react`) for JS-driven motion, CSS for everything else.
- Server Components by default, React Compiler on, react-scan in development, and the persistent shell: see section 10.
- Record the visual system and every significant deviation in an ADR (`docs/adr/NNNN-visual-system.md`; BlogRSS's is `docs/adr/0001-visual-system.md`).
- Tests that guard the design:
  - a contrast test against the token values (every palette, both schemes, every feed colour)
  - a CSS ↔ TS motion-token parity test
  - axe e2e at 1440 and 390 in both themes
  - a layout-shift check on the marketing page
  - a contract test for any Rive file's artboards and sizes

---

## 10. Rendering and performance (mandatory for every screen)

The shell must feel instant and stable, so these rules apply to every screen, and a screen that breaks them isn't done.

1. **A persistent shell.** The sidebar (views, folders and subscriptions with their unread counts and colour dots), the nav links and the header live in the App Router layout that wraps every app route. Navigating between views, feeds, folders and posts never remounts or re-renders that layout. Only the content panel's route segment changes.
2. **Shell parts that change are small leaves that subscribe to their own value.**
   - The active nav link is a leaf that selects `currentPath === href`, so only the two links whose state flipped re-render.
   - Each unread count is a leaf that selects its own number.
   - The search box's placeholder names what a search would cover ("Search Field Notes"), so that one leaf re-renders when the view's feed or folder changes. It is the only shell part allowed to; the shell e2e test exempts it by name.
   - The breadcrumb is its own leaf.
   - The sidebar component itself renders once.
3. **Server Components by default.** Put `"use client"` on the smallest leaf that needs it: a button, a nav link, a count. Never put it on a layout or a list container just to attach a handler.
4. **React Compiler is on** in every build. Don't hand-write `useMemo` or `useCallback` unless the profiler shows that the compiler couldn't help.
5. **Fine-grained selectors everywhere.**
   - Zustand reads use a selector for exactly the value shown (`useStore((s) => s.sidebarCollapsed)`), never the whole store.
   - TanStack Query reads use `select`, so a component re-renders only for the fields it shows. A feed's unread count, for example, selects that one number from the subscriptions query.
   - Lists render rows keyed by id, and each row reads its own data. Marking one post read re-renders that row and the counts it affects, not the list.
6. **Context only for values that never change after mount** (the query client, the store instance). A changing value in context re-renders every consumer.
7. **react-scan runs in development** (and is never shipped in production builds). Run it on every screen before calling the screen done. Any highlight on the shell during navigation is a bug.
8. **It is checked twice:** with the React Profiler (navigate across at least three views and see no commit for the shell), and by an e2e test that navigates across several views and asserts that the sidebar's DOM node is the same one and that its test-build render counter didn't increase.

---

## 11. Definition of done for any screen

- [ ] Uses only tokens, with spacing on the 4px scale and edges aligned to the gutter.
- [ ] Type follows the ladder: 13px app base, weights 400/510/590, tabular numbers.
- [ ] Colour always means something: feed colour sits beside the feed's name, the accent marks only focus or selection, status colours mark only outcomes, and none of them is the only cue.
- [ ] Checked in every palette, not only the default.
- [ ] Every interactive part has hover (fine pointers only), focus-visible, active, disabled, pending and error states.
- [ ] Async actions use pending → success, with errors inline.
- [ ] Reduced-motion variant, with no layout shift and skeletons in the real shape.
- [ ] Checked at 1440 and 390, dark and light, with axe clean.
- [ ] Follows the rendering rules (section 10): Server Components by default, client leaves, fine-grained selectors, clean under react-scan.
- [ ] Navigating between views does not re-render the shell, checked with the profiler and by the e2e test.
- [ ] Survives `break-ui` worst-case data.
- [ ] No glows, gloss, tinted icon tiles, decorative colour, `transition: all`, scale-from-0 or ease-in.

---

## 12. Starter prompt for a new project

> Read `design-directions.md` in the project root and follow section 0: run the skill preflight and ask me for any missing skills, then write `docs/design/direction.md` for this product (references measured at 1440 and 390, the accent, the core activity to make visible, the marketing section plan). Then build the tokens, the primitives with a `/gallery` page, the screens and the marketing page, and finish with the section 13 polish sequence. Use `emil-design-eng` for every design decision.

---

## 13. The process that produced this design

1. **Research before taste.** Screenshot the references (Linear, Stripe and a domain reference) at 1440 and 390, both above the fold and full page. Measure padding, row heights, type and colours. Write `docs/design/direction.md` with the stance, anti-goals (what looks generic and why), tokens, component anatomy, every screen, the signature and the marketing plan. Record it in an ADR.
2. **Tokens first,** with the contrast test and the motion parity test.
3. **Primitives** (button, inputs, overlays, data display), each with gallery entries for every state and the worst-case toggle.
4. **App shell, then each screen.** Keep component APIs stable, so screens mostly change classes and layout.
5. **The signature visual** (the live-activity language), then the **marketing page**, then the explainer animations last.
6. **Final polish, in this order, fixing each pass before the next:**
   1. `break-ui`
   2. `fix-layout-shift`
   3. `mobile-native`
   4. `review-animations`
   5. `emil-design-eng`
   6. an `impeccable` critique of every primary screen (ideally by a second, independent reviewer)
   7. a dedicated **spacing sweep**: padding, gaps and alignment between sections, rows, panels, headers and cards at 1440 and 390
7. **Code review** on two axes (standards and spec), then fix everything it finds.
8. **Screenshot set:** every screen at 1440 and 390, dark and light, collected into an `index.html` grid for review.
