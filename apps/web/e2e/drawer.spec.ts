import type { Page } from "@playwright/test";
import type { Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

// A phone: coarse pointer, no hover, touch events.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `drawer-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function follow(page: Page, feeds: Feeds, title: string) {
  const name = await feeds.create("rss", title);
  await feeds.publish(name, { title: `${title} post` });
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

const menuButton = (page: Page) => page.getByRole("button", { name: "Open menu" });
const drawer = (page: Page) => page.getByRole("dialog", { name: "Menu" });
const left = (page: Page) =>
  page.locator("#sidebar").evaluate((el) => el.getBoundingClientRect().left);

/** Waits until the drawer is fully open and still. */
async function openDrawer(page: Page) {
  await menuButton(page).tap();
  await expect(drawer(page)).toBeVisible();
  await expect.poll(() => left(page)).toBe(0);
}

/** A finger on the screen, through Chrome's own touch input. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y = 500) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  return {
    down: (x: number, y?: number) => send("touchStart", x, y),
    move: (x: number, y?: number) => send("touchMove", x, y),
    up: async () => {
      await send("touchEnd");
      // A fast release starts Chrome's fling, and a tap during a fling only
      // stops it, as on a phone. Slow CI machines are still flinging when the
      // next tap arrives, so let it settle.
      await page.waitForTimeout(500);
    },
  };
}

const renders = (page: Page) =>
  page.evaluate(() => {
    const all = (window as { __renders?: Record<string, number> }).__renders ?? {};
    // The river polls by itself.
    return Object.fromEntries(Object.entries(all).filter(([part]) => !part.startsWith("River")));
  });

test("the drawer reaches everything in the sidebar and closes when a link is chosen", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Feeds" })).toHaveCount(0);

  await openDrawer(page);
  const menu = drawer(page);
  for (const name of ["All", "Unread 1 unread", "Saved", "Settings"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(menu.getByRole("link", { name: "Manage subscriptions" })).toBeVisible();
  await expect(menu.getByRole("searchbox")).toBeVisible();
  // The page behind is out of reach.
  await expect(page.locator("[inert]").getByRole("button", { name: "Add blog" })).toHaveCount(1);

  await menu.getByRole("link", { name: /^Field Notes/ }).tap();
  await expect(page).toHaveURL(`/feeds/${notes.feed.id}`);
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
});

test("searching from the drawer closes it and shows the results", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await openDrawer(page);
  const box = drawer(page).getByRole("searchbox");
  // Nothing typed: nothing to search for, so it stays.
  await box.press("Enter");
  await expect(drawer(page)).toBeVisible();
  await box.fill("field");
  await box.press("Enter");
  await expect(page).toHaveURL("/search?q=field");
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("list", { name: "Posts" })).toContainText(
    "Field Notes post",
  );
});

test("the drawer works from the keyboard, without motion", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toBeVisible();
  // Opened at once: nothing on it is moving.
  expect(await page.locator("#sidebar").evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await left(page)).toBe(0);
  const close = drawer(page).getByRole("button", { name: "Close menu" });
  await expect(close).toBeFocused();

  // Tab never reaches the page behind.
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const behind = await page.evaluate(
      () =>
        document.activeElement !== document.body && !document.activeElement?.closest("#sidebar"),
    );
    expect(behind).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toHaveCount(0);
  await expect(menuButton(page)).toBeFocused();
});

test("opening and closing the drawer re-renders nothing inside the shell", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await openDrawer(page);
  const before = await renders(page);
  expect(before.SubscriptionList).toBe(1);
  // A tap on what still shows of the page closes it.
  await page.touchscreen.tap(375, 500);
  await expect(drawer(page)).toHaveCount(0);
  await openDrawer(page);
  expect(await renders(page)).toEqual(before);
});

test("the drawer follows the finger and goes where it's let go", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await openDrawer(page);
  const touch = await finger(page);

  // A short, slow pull comes back.
  await touch.down(250);
  await touch.move(235);
  const start = await left(page);
  await touch.move(195);
  expect(await left(page)).toBeCloseTo(start - 40, 0);
  await page.waitForTimeout(150);
  await touch.move(194);
  await touch.up();
  await expect.poll(() => left(page)).toBe(0);
  await expect(drawer(page)).toBeVisible();

  // Pulled most of the way, it closes, and no link under the finger is followed.
  await touch.down(250, 100);
  await touch.move(235, 100);
  await touch.move(60, 100);
  await page.waitForTimeout(150);
  await touch.move(59, 100);
  await touch.up();
  await expect(drawer(page)).toHaveCount(0);
  await expect(page).toHaveURL("/");

  // A quick flick closes it too, over a short distance.
  await openDrawer(page);
  await touch.down(250);
  await touch.move(235);
  await touch.move(205);
  await touch.move(175);
  await touch.up();
  await expect(drawer(page)).toHaveCount(0);

  // Dragging up or down scrolls; it never moves the drawer.
  await openDrawer(page);
  await touch.down(150, 500);
  await touch.move(148, 460);
  await touch.move(100, 420);
  expect(await left(page)).toBe(0);
  await touch.up();
  await expect(drawer(page)).toBeVisible();
});

test("closing the drawer while it opens turns it round from where it is", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await expect(menuButton(page)).toBeVisible();
  // Slow every transition down so there's a middle to interrupt.
  await page.addStyleTag({
    content: "#sidebar, #sidebar-scrim { transition-duration: 2s !important; }",
  });
  await menuButton(page).tap();
  await expect.poll(() => left(page)).toBeGreaterThan(-200);
  const jump = await page.evaluate(async () => {
    const sidebar = document.getElementById("sidebar") as HTMLElement;
    const at = () => sidebar.getBoundingClientRect().left;
    const frame = () => new Promise(requestAnimationFrame);
    const before = at();
    (document.getElementById("sidebar-scrim") as HTMLElement).click();
    let biggest = 0;
    let last = before;
    for (let i = 0; i < 12; i++) {
      await frame();
      biggest = Math.max(biggest, Math.abs(at() - last));
      last = at();
    }
    return { before, biggest, after: last };
  });
  expect(jump.before).toBeLessThan(0);
  expect(jump.after).toBeLessThan(jump.before);
  expect(jump.biggest).toBeLessThan(60);
  await expect(drawer(page)).toHaveCount(0);
});

test("the drawer keeps its shadow while it closes, and shows nothing once closed", async ({
  page,
}) => {
  await signUp(page);
  await page.goto("/");
  await openDrawer(page);
  const look = () =>
    page.locator("#sidebar").evaluate((el) => {
      const { boxShadow, visibility } = getComputedStyle(el);
      return { boxShadow, visibility };
    });
  const open = await look();
  expect(open.boxShadow).not.toBe("none");
  await page.addStyleTag({
    content: "#sidebar, #sidebar-scrim { transition-duration: 2s !important; }",
  });
  await page.touchscreen.tap(375, 500);
  await expect.poll(() => left(page)).toBeLessThan(-20);
  expect((await look()).boxShadow).toBe(open.boxShadow);
  await expect(page.locator("#sidebar")).toBeHidden();
  expect((await look()).visibility).toBe("hidden");
});

test("a closing drawer can be caught and pulled back", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await openDrawer(page);
  await page.addStyleTag({
    content: "#sidebar, #sidebar-scrim { transition-duration: 2s !important; }",
  });
  const touch = await finger(page);
  await page.touchscreen.tap(375, 500);
  await expect.poll(() => left(page)).toBeLessThan(-20);
  await touch.down(60);
  const caught = await left(page);
  expect(caught).toBeGreaterThan(-288);
  await page.waitForTimeout(100);
  expect(await left(page)).toBe(caught);
  await touch.move(80);
  await touch.move(110);
  await touch.move(140);
  expect(await left(page)).toBeGreaterThan(caught);
  await touch.up();
  await expect(drawer(page)).toBeVisible();
  await expect.poll(() => left(page)).toBe(0);
});

test("with reduced motion the drawer fades and never slides", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await menuButton(page).tap();
  const moving = await page.locator("#sidebar").evaluate((el) => {
    const properties = el
      .getAnimations()
      .map((a) => (a as CSSTransition).transitionProperty)
      .sort();
    return { left: el.getBoundingClientRect().left, properties };
  });
  expect(moving.left).toBe(0);
  expect(moving.properties).not.toContain("transform");
  await expect(drawer(page)).toBeVisible();
  // The scrim keeps the drawer's time, both ways.
  const fade = (id: string) =>
    page.locator(id).evaluate((el) => {
      const { transitionDuration, transitionTimingFunction } = getComputedStyle(el);
      return [transitionDuration.split(", ")[0], transitionTimingFunction.split(/, (?=\D)/)[0]];
    });
  const easeOut = "cubic-bezier(0.23, 1, 0.32, 1)";
  expect(await fade("#sidebar")).toEqual(["0.18s", easeOut]);
  expect(await fade("#sidebar-scrim")).toEqual(["0.18s", easeOut]);
  await page.touchscreen.tap(375, 500);
  await expect(page.locator('#sidebar[data-state="closed"]')).toBeAttached();
  expect(await fade("#sidebar")).toEqual(["0.14s", easeOut]);
  expect(await fade("#sidebar-scrim")).toEqual(["0.14s", easeOut]);
  await openDrawer(page);

  // Let go of a swipe, it fades from there instead of travelling on.
  const touch = await finger(page);
  await touch.down(250);
  await touch.move(235);
  await touch.move(61);
  // Held still before letting go, so it closes by distance and Chrome starts
  // no fling that would swallow the next tap.
  await page.waitForTimeout(150);
  await touch.move(60);
  const released = -175;
  await expect.poll(() => left(page)).toBe(released);
  await touch.up();
  await expect(page.locator('#sidebar[data-state="closed"]')).toBeAttached();
  expect(await left(page)).toBe(released);
  await expect(page.locator("#sidebar")).toBeHidden();
  await openDrawer(page);
});

test("a drawer left open doesn't outlive a wider window or Back", async ({ page }) => {
  await signUp(page);
  await page.goto("/unread");
  await openDrawer(page);
  await drawer(page).getByRole("link", { name: "Saved" }).tap();
  await expect(page).toHaveURL("/saved");
  await openDrawer(page);
  await page.goBack();
  await expect(page).toHaveURL("/unread");
  await expect(drawer(page)).toHaveCount(0);

  await openDrawer(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add blog" }).first()).toBeVisible();
});

test("the open drawer is accessible in light and dark", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.request.post("/api/v1/folders", { data: { name: "Design" } });
  await page.goto("/");
  await openDrawer(page);
  await expectAccessible(page, [390]);
  await expect(drawer(page)).toBeVisible();
});
