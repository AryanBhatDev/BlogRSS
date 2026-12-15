import type { Locator, Page } from "@playwright/test";
import type { Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `motion-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function follow(page: Page, feeds: Feeds, title: string) {
  const name = await feeds.create("rss", title);
  await feeds.publish(name, { title: `${title} post` });
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return { name, sub: (await res.json()) as Subscription };
}

/** Stretches the motion tokens, so a test can act halfway through. */
const slowly = (page: Page) =>
  page.addStyleTag({
    content: ":root { --dur-pop: 4s; --dur-enter: 4s; --dur-exit: 4s; --dur-dialog-exit: 4s; }",
  });

const opacity = (layer: Locator) => layer.evaluate((el) => Number(getComputedStyle(el).opacity));

/** Waits until the layer is partly see-through, between the two opacities. */
const halfway = (layer: Locator, from = 0.2, to = 0.9) =>
  expect
    .poll(async () => ((o) => o > from && o < to)(await opacity(layer)), { intervals: [10] })
    .toBe(true);

/** The opacity of `selector` at every frame once it is in `state`, for 250ms. */
const framesIn = (page: Page, selector: string, state: string) =>
  page.evaluate(
    ([selector, state]) =>
      new Promise<number[]>((resolve) => {
        const frames: number[] = [];
        let end = Number.POSITIVE_INFINITY;
        const look = () => {
          const el = document.querySelector(`${selector}[data-state="${state}"]`);
          if (el) {
            if (end === Number.POSITIVE_INFINITY) end = performance.now() + 250;
            frames.push(Number(getComputedStyle(el).opacity));
          }
          if (performance.now() < end) requestAnimationFrame(look);
          else resolve(frames);
        };
        look();
      }),
    [selector, state],
  );

const LAYERS = [
  { what: "menu", selector: ".kit-menu", trigger: "Actions for Field Notes" },
  { what: "popover", selector: ".kit-popover", trigger: "Colour of Field Notes" },
  { what: "dialog", selector: ".kit-dialog", trigger: "Add blog" },
];

for (const { what, selector, trigger } of LAYERS) {
  test(`a ${what} closed while it is opening turns round from where it is`, async ({
    page,
    feeds,
  }) => {
    await signUp(page);
    await follow(page, feeds, "Field Notes");
    await page.goto("/subscriptions");
    await slowly(page);
    await page.getByRole("button", { name: trigger }).click();
    const layer = page.locator(selector);
    await halfway(layer);
    const frames = framesIn(page, selector, "closed");
    const before = await opacity(layer);
    await page.keyboard.press("Escape");
    const after = await frames;
    // It never flashes to fully there first: each frame is fainter than the last.
    expect(after[0]).toBeGreaterThan(before - 0.1);
    expect(Math.max(...after)).toBe(after[0]);
    expect(after[0]).toBeLessThan(0.99);
    expect(after.at(-1)).toBeLessThan(after[0] as number);
  });
}

for (const { what, selector, trigger } of LAYERS.slice(0, 2)) {
  test(`a ${what} reopened while it is closing carries on from where it is`, async ({
    page,
    feeds,
  }) => {
    await signUp(page);
    await follow(page, feeds, "Field Notes");
    await page.goto("/subscriptions");
    const button = page.getByRole("button", { name: trigger });
    await button.click();
    const layer = page.locator(selector);
    await expect.poll(() => opacity(layer)).toBe(1);
    await slowly(page);
    await button.click();
    await halfway(layer, 0.4);
    const before = await opacity(layer);
    const frames = framesIn(page, selector, "open");
    await button.click();
    const after = await frames;
    expect(after[0]).toBeGreaterThan(before - 0.25);
    expect(after.at(-1)).toBeGreaterThan(after[0] as number);
  });
}

test("the page behind a closing dialog can be clicked at once", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/subscriptions");
  await page.getByRole("button", { name: "Add blog" }).click();
  await expect.poll(() => opacity(page.locator(".kit-dialog"))).toBe(1);
  await slowly(page);
  const saved = await page.locator('#sidebar a[href="/saved"]').boundingBox();
  await page.keyboard.press("Escape");
  await expect(page.locator(".kit-dialog")).toHaveAttribute("data-state", "closed");
  await page.mouse.click((saved?.x ?? 0) + 20, (saved?.y ?? 0) + 10);
  await expect(page).toHaveURL("/saved");
});

test("a dialog reopened while it is closing starts fresh and takes the focus", async ({ page }) => {
  await signUp(page);
  await page.goto("/subscriptions");
  const button = page.getByRole("banner").getByRole("button", { name: "Add blog" });
  const at = await button.boundingBox();
  await button.click();
  const field = page.locator(".kit-dialog").getByRole("textbox").first();
  await field.fill("half an address");
  await slowly(page);
  await page.keyboard.press("Escape");
  await page.mouse.click((at?.x ?? 0) + 10, (at?.y ?? 0) + 10);
  await expect(page.locator(".kit-dialog")).toHaveAttribute("data-state", "open");
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
});

/**
 * From now on, notes every property that any animation or transition changes,
 * and the scale and translate of every layer at each frame while it closes: a
 * layer can also jump, with no animation to see.
 */
const watchMotion = (page: Page) =>
  page.evaluate(() => {
    const seen = new Set<string>();
    const closing = new Set<string>();
    Object.assign(window, { __moved: seen, __closing: closing });
    const look = () => {
      for (const layer of document.querySelectorAll('[class*="kit-"][data-state="closed"]')) {
        // Buttons that open a layer have a data-state too.
        const kind = layer.className.match(/kit-(menu|popover|dialog|tooltip)(?=\s|$)/)?.[0];
        if (!kind) continue;
        const { scale, translate } = getComputedStyle(layer);
        closing.add(`${kind}: scale ${scale}, translate ${translate}`);
      }
      for (const animation of document.getAnimations()) {
        const effect = animation.effect as KeyframeEffect;
        for (const frame of effect.getKeyframes()) {
          for (const property of Object.keys(frame)) {
            if (!["offset", "computedOffset", "easing", "composite"].includes(property)) {
              seen.add(`${property} on ${(effect.target as Element)?.className}`);
            }
          }
        }
      }
      requestAnimationFrame(look);
    };
    look();
  });

const MOVES = /^(transform|translate|scale|rotate|width|height|top|left|strokeDashoffset|filter)/;
const moved = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __moved: Set<string> }).__moved]);
/** What each kind of layer looked like while closing, when it stays in place. */
const inPlace = (...kinds: string[]) => kinds.map((k) => `${k}: scale 1, translate none`);
const closings = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { __closing: Set<string> }).__closing].sort());

test("layers opened from the keyboard fade and don't move", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/subscriptions");
  await watchMotion(page);
  for (const { selector, trigger } of LAYERS) {
    await page.getByRole("button", { name: trigger }).press("Enter");
    await expect.poll(() => opacity(page.locator(selector))).toBe(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(selector)).toHaveCount(0);
  }
  const properties = await moved(page);
  expect(properties.filter((p) => p.startsWith("opacity on kit-")).length).toBeGreaterThan(0);
  expect(properties.filter((p) => MOVES.test(p) && p.includes("kit-"))).toEqual([]);
  expect(await closings(page)).toEqual(inPlace("kit-dialog", "kit-menu", "kit-popover"));
});

test("with reduced motion nothing in the app moves, it only fades", async ({ page, feeds }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page);
  const { name } = await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await watchMotion(page);

  // The river: new posts arrive.
  await feeds.publish(name, { title: "Fresh news" });
  await page.getByRole("button", { name: "1 new post" }).click();
  await expect(page.getByRole("link", { name: "Fresh news" })).toBeVisible();

  // The shell: the rail, a tooltip and back (client-side, so the watch goes on).
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.locator("#sidebar").getByRole("link", { name: "Saved" }).hover();
  await expect(page.getByRole("tooltip").filter({ hasText: "Saved" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await page.getByRole("link", { name: "Manage subscriptions" }).click();

  for (const { selector, trigger } of LAYERS) {
    await page.getByRole("button", { name: trigger }).click();
    await expect.poll(() => opacity(page.locator(selector))).toBe(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Actions for Field Notes" }).click();
  await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect.poll(() => opacity(confirm)).toBe(1);
  await confirm.getByRole("button", { name: "Unsubscribe" }).click();
  await expect(page.getByRole("heading", { name: "Follow your first blog" })).toBeVisible();

  // The drawer.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect.poll(() => opacity(page.locator("#sidebar"))).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#sidebar")).toBeHidden();

  const properties = await moved(page);
  expect(properties.filter((p) => p.startsWith("opacity")).length).toBeGreaterThan(0);
  expect(properties.filter((p) => MOVES.test(p))).toEqual([]);
  expect(await closings(page)).toEqual(
    inPlace("kit-dialog", "kit-menu", "kit-popover", "kit-tooltip"),
  );
});

test("a pressed row and link darken under the mouse too", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await follow(page, feeds, "Weekly Digest");
  await page.goto("/");
  const background = (el: Locator) =>
    el.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((a) => a.finished));
      return getComputedStyle(node).backgroundColor;
    });
  const pressed = async (el: Locator) => {
    await el.hover();
    const hover = await background(el);
    await page.mouse.down();
    const down = await background(el);
    // Let go somewhere else, so nothing is followed.
    await page.mouse.move(700, 880);
    await page.mouse.up();
    expect(down).not.toBe(hover);
  };
  await pressed(page.locator('#sidebar a[href="/saved"]'));
  await page.getByRole("link", { name: "Field Notes post" }).click();
  await expect(page).toHaveURL(/\/posts\//);
  await expect(page.locator(".post-nav-link").first()).toBeVisible();
  await pressed(page.locator(".post-nav-link").first());
});
