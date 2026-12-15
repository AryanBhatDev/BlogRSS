# 0002: Radix Primitives behind `components/kit/`

Status: accepted (2026-12-15)

## Context

The web app needs accessible menus, dialogs, popovers, tooltips, tabs and selects (spec #1), styled only with the tokens in `apps/web/app/globals.css`. Keyboard, focus and ARIA are hard to get right by hand, so the kit wraps an unstyled primitive library. The candidates were `ui-sdk` (which the `taste` skill pairs with), Radix Primitives, Base UI and React Aria.

## Decision

`components/kit/` wraps **Radix Primitives**. Toasts use **Sonner** and phone sheets use **Vaul** when those screens arrive.

- Radix is mature and widely used (shadcn, Vercel's design system, Linear's navigation), and its `data-state` attributes and transform-origin variables give CSS enter and exit motion without a JS animation library, as `DESIGN-DIRECTIONS.md` section 7 asks.
- `ui-sdk` is newer and pairs with `taste`'s style skills, which BlogRSS doesn't use; the direction is the visual system.
- Base UI has a near-identical shape, so a later switch is cheap; being newer is not a reason to start there.

## Consequences

- Kit components animate on `[data-state]` with CSS transitions using the motion tokens, and popovers scale from `var(--radix-popover-content-transform-origin)`. The Cmd+K palette uses Radix Dialog with no animation.
- No feature imports Radix directly; features import from `components/kit/`.
