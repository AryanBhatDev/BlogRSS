import type { Page } from "@playwright/test";
import type { Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

const DESKTOP = { width: 1440, height: 900 };
test.use({ viewport: DESKTOP });

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `rail-${id}@example.com`, password: "correct horse" },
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

const collapse = (page: Page) => page.getByRole("button", { name: "Collapse sidebar" });
const expand = (page: Page) => page.getByRole("button", { name: "Expand sidebar" });
const nav = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const width = (page: Page) =>
  page.locator("#sidebar").evaluate((el) => el.getBoundingClientRect().width);

const renders = (page: Page) =>
  page.evaluate(() => {
    const all = (window as { __renders?: Record<string, number> }).__renders ?? {};
    return Object.fromEntries(Object.entries(all).filter(([part]) => !part.startsWith("River")));
  });

test("the sidebar collapses to a rail, stays so after a reload, and expands again", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await expect(nav(page).getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  const before = await renders(page);

  await collapse(page).click();
  await expect.poll(() => width(page)).toBe(48);
  // Every view is still one click away, under the same name.
  for (const name of ["All 1 unread", "Unread 1 unread", "Saved"]) {
    await expect(nav(page).getByRole("link", { name, exact: true })).toBeInViewport();
  }
  await expect(page.locator("#sidebar").getByRole("link", { name: "Search" })).toBeVisible();
  await expect(page.locator("#sidebar").getByRole("link", { name: "Settings" })).toBeVisible();
  // A feed would be a coloured dot and nothing else, so feeds wait in the full sidebar.
  await expect(nav(page).getByRole("link", { name: /^Field Notes/ })).toHaveCount(0);

  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("#sidebar")).toBeAttached();
  expect(await width(page)).toBe(48);

  await expand(page).click();
  await expect.poll(() => width(page)).toBe(240);
  await expect(nav(page).getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  const { SubscriptionList } = await renders(page);
  expect(SubscriptionList).toBe(before.SubscriptionList);
});

test("collapsing re-renders nothing inside the shell", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await expect(nav(page).getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  const before = await renders(page);
  await collapse(page).click();
  await expect.poll(() => width(page)).toBe(48);
  await expand(page).click();
  await expect.poll(() => width(page)).toBe(240);
  expect(await renders(page)).toEqual(before);
});

test("the rail works from the keyboard, without motion, and names its icons", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await collapse(page).focus();
  await page.keyboard.press("Enter");
  // There at once, and the same button has the focus.
  expect(await width(page)).toBe(48);
  await expect(expand(page)).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator("#sidebar").getByRole("link", { name: "Search" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nav(page).getByRole("link", { name: "All" })).toBeFocused();
  // The ones before it may still be fading out.
  await expect(page.getByRole("tooltip").filter({ hasText: /^All$/ })).toHaveCount(1);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/unread");
  await expect.poll(() => width(page)).toBe(48);
});

test("the search page has its own box when the sidebar's is put away", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await collapse(page).click();
  await page.locator("#sidebar").getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL("/search");
  const box = page.getByRole("searchbox").filter({ visible: true });
  await expect(box).toHaveCount(1);
  await expect(box).toBeFocused();
});

test("with reduced motion the rail is there at once", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await collapse(page).click();
  expect(await width(page)).toBe(48);
});

test("a collapsed sidebar is still a full drawer on a phone", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await collapse(page).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  await expect(menu.getByRole("searchbox")).toBeVisible();
  expect(await width(page)).toBe(288);
});

test("the rail is accessible in light and dark", async ({ page, feeds, expectAccessible }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/");
  await collapse(page).click();
  await expect.poll(() => width(page)).toBe(48);
  await expectAccessible(page, [1440]);
});
