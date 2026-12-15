import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { hugeCounts, LONG_URL, misfits, RTL_TITLE, worstLibrary } from "./worst-case";

// 320 is also 1280 at 400% zoom (WCAG 1.4.10); 720 is 1440 at 200%.
const WIDTHS = [320, 390, 720, 768, 1440];

/** Set E2E_SHOTS to a folder to keep a picture of every screen. */
const SHOTS = process.env.E2E_SHOTS;

async function checkAt(page: Page, where: string, widths = WIDTHS) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(300);
    if (SHOTS) {
      const name = where.replace(/[^\w]+/g, "-").slice(0, 60);
      await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` });
    }
    expect.soft(await misfits(page), `${where} at ${width}px`).toEqual([]);
  }
}

test("worst-case data fits every screen", async ({ page, feeds, expectAccessible }) => {
  test.setTimeout(240_000);
  const { folders, subs, posts, allPosts } = await worstLibrary(page, feeds);
  await hugeCounts(page);
  for (const [where, path] of [
    ["all", "/"],
    ["unread", "/unread"],
    ["saved", "/saved"],
    ["long folder", `/folders/${folders.long.id}`],
    ["rtl folder", `/folders/${folders.rtl.id}`],
    ["empty folder", `/folders/${folders.empty.id}`],
    ["long feed", `/feeds/${subs.long.feed.id}`],
    ["rtl feed", `/feeds/${subs.rtl.feed.id}`],
    ["quiet feed", `/feeds/${subs.quiet.feed.id}`],
    ["long post", `/posts/${posts.long}`],
    ["url post", `/posts/${posts.url}`],
    ["rtl post", `/posts/${posts.rtl}`],
    ["results", `/search?q=example&feedId=${subs.long.feed.id}`],
    ["no results", `/search?q=${encodeURIComponent(LONG_URL)}&feedId=${subs.unbroken.feed.id}`],
    ["subscriptions", "/subscriptions"],
    ["settings", "/settings"],
    ["missing", "/nothing-here"],
  ] as const) {
    await page.setViewportSize({ width: 1440, height: 844 });
    await page.goto(path);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
    await page.waitForTimeout(300);
    await checkAt(page, where);
  }
  // Every other awkward post.
  for (const id of allPosts) {
    await page.goto(`/posts/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    await checkAt(page, `post ${id}`, [320, 1440]);
  }
  await page.goto(`/posts/${posts.long}`);
  await expectAccessible(page);
});

test("a river keeps its shape whatever a feed sends", async ({ page, feeds }) => {
  await worstLibrary(page, feeds);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const rows = page.getByRole("list", { name: "Posts" }).getByRole("listitem");
    await expect(rows.first()).toBeVisible();

    // A micro post is two lines of its text at most, then its blog: 81px.
    const heights = await rows.evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).offsetHeight),
    );
    expect(Math.max(...heights), `tallest row at ${width}px`).toBeLessThanOrEqual(81);

    // A thumbnail that can't load leaves its space, not a broken-image icon.
    const broken = rows.filter({ hasText: "**bold**" }).locator("img");
    await expect(broken).toBeHidden();
    expect(await broken.evaluate((img) => (img as HTMLElement).offsetWidth)).toBe(40);

    // Right-to-left names still sit beside the mark they belong to.
    const title = rows.getByRole("link", { name: RTL_TITLE });
    expect(await gapBefore(title)).toBeLessThanOrEqual(13);
  }
  const name = /^مدونة نور/;
  await page.goto("/subscriptions");
  expect(await gapBefore(page.getByRole("main").getByRole("link", { name }))).toBeLessThanOrEqual(
    13,
  );
  await page.getByRole("button", { name: /^Feeds in مدونات/ }).click();
  const row = page.getByRole("navigation", { name: "Feeds" }).getByRole("link", { name });
  expect(await gapBefore(row.locator("[dir=auto]"))).toBeLessThanOrEqual(13);
});

/** From the mark in front of a name (a dot's slot) to the name's first pixel. */
const gapBefore = (name: Locator) =>
  name.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return Math.max(text.left, box.left) - box.left;
  });

test("worst-case data fits every menu and dialog", async ({ page, feeds }) => {
  test.setTimeout(120_000);
  const { folders, subs } = await worstLibrary(page, feeds);
  await hugeCounts(page);
  const main = page.locator("main");
  for (const width of [320, 1440]) {
    const at = (where: string) => checkAt(page, where, [width]);
    await page.setViewportSize({ width, height: 844 });

    await page.goto(`/folders/${folders.long.id}`);
    const menu = page.getByRole("button", { name: "Open menu" });
    if (width < 768) await menu.click();
    for (const toggle of await page.getByRole("button", { name: /^Feeds in/ }).all()) {
      await toggle.click();
    }
    await at("sidebar");

    await page.goto("/");
    await page.locator("header").getByRole("button", { name: "Add blog" }).click();
    await page.getByRole("dialog").getByRole("combobox").selectOption({ index: 1 });
    await page.getByRole("dialog").getByRole("textbox").first().fill("http://127.0.0.1:1/nothing");
    await page.getByRole("dialog").getByRole("button", { name: "Add blog" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await at("add blog");
    await page.keyboard.press("Escape");

    await page.keyboard.press("ControlOrMeta+k");
    await at("palette");
    await page.keyboard.press("Escape");

    await page.goto("/subscriptions");
    const actions = main.getByRole("button", { name: `Actions for ${subs.long.title}` });
    await page.request.patch(`/api/v1/subscriptions/${subs.long.id}`, {
      data: { title: "Renamed" },
    });
    await page.reload();
    await main.getByRole("button", { name: "Actions for Renamed" }).click();
    await at("subscription menu");
    await page.getByRole("menuitem", { name: "Move to folder" }).click();
    await at("move to folder");
    await page.keyboard.press("Escape");
    await page.request.patch(`/api/v1/subscriptions/${subs.long.id}`, { data: { title: "" } });
    await page.reload();
    await actions.click();
    await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
    await at("unsubscribe");
    await page.keyboard.press("Escape");
    await main.getByRole("button", { name: `Actions for ${folders.long.name}` }).click();
    await page.getByRole("menuitem", { name: "Delete folder" }).click();
    await at("delete folder");
    await page.keyboard.press("Escape");
    await main.getByRole("button", { name: `Actions for ${folders.long.name}` }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await at("rename folder");
  }
});
