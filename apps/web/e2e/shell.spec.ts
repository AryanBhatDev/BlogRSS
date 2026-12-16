import type { Locator, Page } from "@playwright/test";
import type { PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `grace-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** Follows a new feed with `posts` items; returns the subscription. */
async function follow(page: Page, feeds: Feeds, feedTitle: string, posts: number, title?: string) {
  const name = await feeds.create("rss", feedTitle);
  for (let i = 0; i < posts; i++) {
    await feeds.publish(name, { title: `${feedTitle} post ${i + 1}` });
  }
  const res = await page.request.post("/api/v1/subscriptions", {
    data: title ? { url: feeds.url(name), title } : { url: feeds.url(name) },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const breadcrumb = (page: Page) => page.getByRole("navigation", { name: "Breadcrumb" });

test("the sidebar lists All and each subscription with its colour and unread count", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", 3);
  const digest = await follow(page, feeds, "Weekly Digest", 2);

  await page.goto("/");
  const nav = sidebar(page);
  await expect(nav.getByRole("link", { name: "All", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.getByRole("link", { name: "Unread 5 unread" })).toBeVisible();
  const notesLink = nav.getByRole("link", { name: "Field Notes 3 unread" });
  await expect(notesLink).toBeVisible();
  await expect(notesLink.locator(`[data-feed-color="${notes.color}"]`)).toBeVisible();
  const digestLink = nav.getByRole("link", { name: "Weekly Digest 2 unread" });
  await expect(digestLink.locator(`[data-feed-color="${digest.color}"]`)).toBeVisible();

  await expectAccessible(page);
});

test("a long subscription name is truncated and shown in full in a tooltip", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const long =
    "The Extraordinarily Long Name Of A Blog That Never Learned When To Stop Talking About Itself";
  await follow(page, feeds, "Long", 1, long);
  await follow(page, feeds, "Short", 1);

  await page.goto("/");
  const nav = sidebar(page);
  const longLink = nav.getByRole("link", { name: `${long} 1 unread` });
  const box = await longLink.boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(240);

  await longLink.hover();
  await expect(page.getByRole("tooltip")).toHaveText(long);

  await page.mouse.move(800, 600, { steps: 5 });
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await nav.getByRole("link", { name: "Short 1 unread" }).hover();
  await page.waitForTimeout(800);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("the header's actions line up with the list below them", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("rss", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers" });
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  await page.goto("/");
  const right = (el: Locator) => el.evaluate((node) => node.getBoundingClientRect().right);
  const main = page.getByRole("main");
  // Where the scrollbar takes up room, the header leaves the same room.
  const time = main.getByRole("listitem").first().locator("time");
  expect(await right(page.getByRole("banner").getByRole("button", { name: "Add blog" }))).toBe(
    await right(time),
  );
});

test("the header breadcrumb follows the route", async ({ page, feeds }) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", 1);

  await page.goto("/");
  await expect(breadcrumb(page)).toHaveText("All");

  await sidebar(page)
    .getByRole("link", { name: /^Field Notes/ })
    .click();
  await expect(page).toHaveURL(`/feeds/${notes.feed.id}`);
  const crumbs = breadcrumb(page);
  await expect(crumbs.getByRole("link", { name: "All" })).toHaveAttribute("href", "/");
  await expect(crumbs.getByText("Field Notes")).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Field Notes" })).toBeVisible();

  await crumbs.getByRole("link", { name: "All" }).click();
  await expect(page).toHaveURL("/");
  await expect(breadcrumb(page)).toHaveText("All");
});

/**
 * Render counts of the shell's parts, kept only in test builds. Content-panel
 * parts (the river's, named "River…") change with the page and are left out.
 */
const renders = (page: Page) =>
  page.evaluate(() => {
    const all = (window as { __renders?: Record<string, number> }).__renders ?? {};
    return Object.fromEntries(Object.entries(all).filter(([part]) => !part.startsWith("River")));
  });

/** Shell leaves that name the view on screen, so they re-render when it changes. */
const FOLLOWS_VIEW = ["Breadcrumb", "MarkAllRead", "SearchBox", "SearchLink"];

test("navigating between views neither remounts nor re-renders the sidebar", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", 2);
  await follow(page, feeds, "Weekly Digest", 1);
  await page.request.post("/api/v1/folders", { data: { name: "Design" } });

  await page.goto("/");
  const nav = sidebar(page);
  await expect(nav.getByRole("link", { name: /^Weekly Digest/ })).toBeVisible();
  await nav.evaluate((el) => {
    (el as HTMLElement & { __marked?: boolean }).__marked = true;
  });
  const before = await renders(page);
  expect(before.SubscriptionList).toBe(1);

  for (const name of [
    /^Field Notes/,
    /^Weekly Digest/,
    /^All/,
    /^Unread/,
    /^Saved/,
    /^Design/,
    /^Field Notes/,
  ]) {
    await nav.getByRole("link", { name }).click();
    await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  // The very same DOM node: nothing remounted it.
  expect(await nav.evaluate((el) => (el as HTMLElement & { __marked?: boolean }).__marked)).toBe(
    true,
  );
  // Only the links whose active state flipped (and the breadcrumb, "Mark all
  // as read" and search, which follow the view) re-rendered: never the list,
  // its rows or the counts.
  const after = await renders(page);
  for (const [part, count] of Object.entries(after)) {
    if (part.startsWith("NavLink:") || FOLLOWS_VIEW.includes(part)) continue;
    expect(count, `${part} re-rendered`).toBe(before[part]);
  }
});

test("a changed unread count re-renders only that count", async ({ page, feeds }) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", 2);
  await follow(page, feeds, "Weekly Digest", 1);

  await page.goto("/");
  const nav = sidebar(page);
  await expect(nav.getByRole("link", { name: "Field Notes 2 unread" })).toBeVisible();
  const before = await renders(page);

  const posts = (await (
    await page.request.get(`/api/v1/posts?feedId=${notes.feed.id}`)
  ).json()) as PostPage;
  const read = await page.request.put(`/api/v1/posts/${posts.items[0]?.id}/read`);
  expect(read.status()).toBe(204);
  // The reader comes back to the tab: counts refresh.
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));

  await expect(nav.getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Unread 2 unread" })).toBeVisible();
  const after = await renders(page);
  const changed = Object.keys(after).filter((part) => after[part] !== before[part]);
  expect(changed.sort()).toEqual([`UnreadCount:feed:${notes.feed.id}`, "UnreadCount:all"].sort());
});
