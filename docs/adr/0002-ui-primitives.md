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

- Kit components animate on `[data-state]` with CSS transitions using the motion tokens (Radix only waits for animations, so a closing layer also runs `kit-hold`, which changes nothing), and popovers scale from `var(--radix-popover-content-transform-origin)`. The Cmd+K palette uses Radix Dialog with no animation.
- No feature imports Radix directly; features import from `components/kit/`.

## Amendment: the phone drawer (2026-12-15, ticket #12)

The sidebar's drawer is not built on Radix Dialog or Vaul. Both mount their content in a portal when they open, which would mean a second copy of the sidebar, or a remount, and the shell must do neither (`DESIGN-DIRECTIONS.md` section 10). Instead `components/shell/shell-frame.tsx` turns the sidebar that is already there into a `role="dialog"`, makes the page behind it `inert`, and moves focus; `use-drawer-swipe.ts` adds the swipe. Other phone sheets, whose content can mount on opening, still use Vaul.
