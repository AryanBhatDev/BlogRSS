import type { Page } from "@playwright/test";
import type { Folder, PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

// A phone: coarse pointer, no hover, touch events, a real mobile viewport.
const PHONE = { width: 390, height: 844 };
test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `mobile-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** A reader with a folder, two blogs and a post with something to download. */
async function library(page: Page, feeds: Feeds) {
  await signUp(page);
  const folder = (await (
    await page.request.post("/api/v1/folders", { data: { name: "Design" } })
  ).json()) as Folder;
  const follow = async (title: string, folderId?: string) => {
    const name = await feeds.create("rss", title);
    for (const n of [1, 2, 3]) {
      await feeds.publish(name, {
        title: `${title} post ${n}`,
        content: `<p>Short. <a href="https://example.com">A link in a sentence</a>.</p>`,
        enclosures: [{ url: feeds.imageUrl("a"), type: "audio/mpeg", length: 1000 }],
      });
    }
    const res = await page.request.post("/api/v1/subscriptions", {
      data: { url: feeds.url(name), ...(folderId ? { folderId } : {}) },
    });
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()) as Subscription;
  };
  const notes = await follow("Field Notes", folder.id);
  await follow("Weekly Digest");
  const posts = (await (
    await page.request.get(`/api/v1/posts?feedId=${notes.feed.id}`)
  ).json()) as PostPage;
  return { folder, notes, post: posts.items[1]?.id };
}

/**
 * What a finger can't hit: every control whose hit area, measured with
 * elementFromPoint through its middle, is under 44px either way. Links in a
 * sentence are exempt (WCAG 2.5.8), as is anything behind an open layer.
 */
const smallTargets = (page: Page) =>
  page.evaluate(async () => {
    const CONTROLS =
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="menuitem"], [role="menuitemradio"]';
    const layer = document.querySelector(
      ':is([role="dialog"], [role="alertdialog"], [role="menu"])[data-state="open"]',
    );
    const small: string[] = [];
    for (const el of (layer ?? document).querySelectorAll<HTMLElement>(CONTROLS)) {
      if (el.closest(".article") || el.closest("[inert]")) continue;
      // A radio or file input hidden inside its label is hit through the label.
      const label = el instanceof HTMLInputElement ? el.closest("label") : null;
      const target = label ?? el;
      if (!target.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const own = el.getBoundingClientRect();
      if (!label && own.width <= 1) continue; // sr-only
      target.scrollIntoView({ block: "center", inline: "center" });
      await new Promise(requestAnimationFrame);
      const r = target.getBoundingClientRect();
      const x = r.left + Math.min(r.width / 2, 100);
      const y = r.top + r.height / 2;
      const hits = (px: number, py: number) => {
        const at = document.elementFromPoint(px, py);
        return !!at && target.contains(at);
      };
      const reach = (dx: number, dy: number) => {
        let n = 0;
        while (n < 60 && hits(x + dx * (n + 1), y + dy * (n + 1))) n++;
        return n;
      };
      const w = reach(-1, 0) + reach(1, 0) + 1;
      const h = reach(0, -1) + reach(0, 1) + 1;
      if (w < 43 || h < 43) {
        const name = (el.getAttribute("aria-label") ?? target.textContent ?? "").trim();
        small.push(`${el.tagName.toLowerCase()} "${name.slice(0, 40)}" ${w}x${h}`);
      }
    }
    return small;
  });

/** Inputs iOS would zoom into. */
const zoomingInputs = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("input, select, textarea")]
      .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 1)
      .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => el.outerHTML.slice(0, 80)),
  );

/** The page is exactly the screen: no sideways scroll, and no document scroll in the app. */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const doc = document.documentElement;
    return { x: doc.scrollWidth - innerWidth, y: doc.scrollHeight - innerHeight };
  });

async function check(page: Page, where: string, scrolls = false) {
  expect.soft(await smallTargets(page), `${where}: targets under 44px`).toEqual([]);
  expect.soft(await zoomingInputs(page), `${where}: inputs iOS zooms into`).toEqual([]);
  const { x, y } = await overflow(page);
  expect.soft(x, `${where}: scrolls sideways`).toBeLessThanOrEqual(0);
  if (!scrolls) expect.soft(y, `${where}: the document scrolls`).toBeLessThanOrEqual(0);
}

test("login and register fit a phone", async ({ page }) => {
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("button")).toBeVisible();
    await check(page, path, true);
  }
});

test("every screen fits a phone and a finger", async ({ page, feeds }) => {
  test.slow();
  const { folder, notes, post } = await library(page, feeds);
  for (const path of [
    "/",
    "/unread",
    `/folders/${folder.id}`,
    `/feeds/${notes.feed.id}`,
    `/posts/${post}`,
    "/search",
    `/search?q=post&feedId=${notes.feed.id}`,
    "/subscriptions",
    "/settings",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    await page.waitForTimeout(300);
    await check(page, path);
  }
});

test("menus, dialogs and the drawer fit a finger", async ({ page, feeds }) => {
  test.slow();
  await library(page, feeds);
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).tap();
  await page.getByRole("button", { name: "Feeds in Design" }).tap();
  await page.waitForTimeout(400);
  await check(page, "drawer");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Add blog" }).tap();
  await page.waitForTimeout(300);
  await check(page, "add blog");

  await page.goto("/subscriptions");
  const actions = page.getByRole("button", { name: "Actions for Field Notes" });
  await actions.tap();
  await page.waitForTimeout(300);
  await check(page, "subscription menu");
  await page.getByRole("menuitem", { name: /Unsubscribe/ }).tap();
  await page.waitForTimeout(300);
  await check(page, "unsubscribe");
  await page.getByRole("button", { name: "Cancel" }).tap();
  await page.getByRole("button", { name: "Colour of Field Notes" }).tap();
  await page.waitForTimeout(300);
  await check(page, "colours");
});

test("the browser's bars follow the palette and the mode", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  const bars = page.locator('meta[name="theme-color"]');
  await expect(bars).toHaveAttribute("content", "rgb(236, 245, 250)"); // Tide, #ecf5fa
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(bars).toHaveAttribute("content", "rgb(8, 16, 19)"); // Tide, #081013
  await page.getByText("Graphite").tap();
  await expect(bars).toHaveAttribute("content", "rgb(13, 14, 16)"); // Graphite, #0d0e10
  await page.getByText("Light", { exact: true }).tap();
  await expect(bars).toHaveAttribute("content", "rgb(242, 243, 246)"); // Graphite, #f2f3f6
});
