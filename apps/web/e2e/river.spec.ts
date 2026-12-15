import type { Page, Route } from "@playwright/test";
import type { PostPage, Subscription } from "@repo/api-types";
import { expect, type FeedFormat, type FeedItem, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** Follows a new feed holding `items` (first = oldest); returns the subscription. */
async function follow(
  page: Page,
  feeds: Feeds,
  format: FeedFormat,
  feedTitle: string,
  items: FeedItem[],
) {
  const name = await feeds.create(format, feedTitle);
  for (const item of items) await feeds.publish(name, item);
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const river = (page: Page) => page.getByRole("main").getByRole("list", { name: "Posts" });
const rows = (page: Page) => river(page).getByRole("listitem");
const skeletonRows = (page: Page) => page.getByRole("main").locator("[data-skeleton-row]");

test("river rows show each post's title, feed, author, time, summary, thumbnail and read state", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const digest = await follow(page, feeds, "json", "Weekly Digest", [
    {
      title: "Notes on the long now",
      author: "Stewart Brand",
      content: `<p>Clocks that tick once a year.</p><img src="${feeds.imageUrl("clock")}" alt="">`,
      publishedAt: minutesAgo(3 * 60),
    },
    { title: "", content: "<p>Just a quick thought about feeds.</p>", publishedAt: minutesAgo(5) },
  ]);
  await follow(page, feeds, "atom", "Field Notes", [
    { title: "Pressing flowers", author: "Mary Delany", publishedAt: minutesAgo(2 * 24 * 60) },
  ]);

  // Read one post through the API; the river shows it as read.
  const posts = (await (await page.request.get("/api/v1/posts")).json()) as PostPage;
  const pressing = posts.items.find((p) => p.title === "Pressing flowers");
  expect(pressing).toBeDefined();
  await page.request.put(`/api/v1/posts/${pressing?.id}/read`);

  await page.goto("/");
  await expect(rows(page)).toHaveCount(3);

  // Newest first: the micro post shows its summary in place of a title.
  const micro = rows(page).nth(0);
  await expect(
    micro.getByRole("link", { name: "Just a quick thought about feeds." }),
  ).toBeVisible();
  await expect(micro).toContainText("Weekly Digest");
  await expect(micro.locator(`[data-feed-color="${digest.color}"]`)).toBeVisible();
  await expect(micro.locator("time")).toHaveText("5m");

  const longNow = rows(page).nth(1);
  await expect(longNow.getByRole("link", { name: "Notes on the long now" })).toBeVisible();
  await expect(longNow).toContainText("Stewart Brand");
  await expect(longNow).toContainText("Clocks that tick once a year.");
  await expect(longNow.locator("time")).toHaveText("3h");
  const thumb = longNow.locator("img");
  await expect(thumb).toHaveAttribute("src", feeds.imageUrl("clock"));
  const box = await thumb.boundingBox();
  expect([box?.width, box?.height]).toEqual([40, 40]);

  const read = rows(page).nth(2);
  await expect(read.getByRole("link", { name: "Pressing flowers" })).toBeVisible();
  await expect(read).toContainText("Field Notes");
  await expect(read).toContainText("Mary Delany");
  await expect(read.locator("time")).toHaveText("2d");

  // Unread is told by words and weight, not colour.
  await expect(longNow.getByText("Unread", { exact: true })).toHaveCount(1);
  await expect(read.getByText("Unread", { exact: true })).toHaveCount(0);
  const weight = (row: typeof read) =>
    row.getByRole("link").evaluate((el) => getComputedStyle(el).fontWeight);
  expect(await weight(longNow)).toBe("510");
  expect(await weight(read)).toBe("400");

  await expectAccessible(page);
});

test("scrolling pages through every post once, newest first", async ({ page, feeds }) => {
  await signUp(page);
  const total = 70;
  const items = Array.from({ length: total }, (_, i) => ({
    title: `Post ${String(i + 1).padStart(2, "0")}`,
    publishedAt: minutesAgo(total - i),
  }));
  await follow(page, feeds, "rss", "Busy Blog", items);

  await page.goto("/");
  await expect(rows(page).first()).toContainText("Post 70");
  // Keep scrolling to the end until no more pages arrive.
  await expect(async () => {
    await page.getByRole("main").evaluate((main) => main.scrollTo(0, main.scrollHeight));
    await expect(rows(page)).toHaveCount(total, { timeout: 1000 });
  }).toPass();

  const titles = await river(page).getByRole("link").allTextContents();
  expect(titles).toEqual(items.map((i) => i.title).reverse());
});

test("eight skeleton rows appear only after 150ms and match the rows' height", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "rss", "Slow Blog", [{ title: "Worth the wait" }]);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let seenAtRequest = -1;
  await page.route("**/api/v1/posts*", async (route: Route) => {
    seenAtRequest = await skeletonRows(page).count();
    await held;
    await route.continue();
  });

  await page.goto("/");
  await expect.poll(() => seenAtRequest).toBe(0);
  await expect(skeletonRows(page)).toHaveCount(8);
  const skeletonHeight = (await skeletonRows(page).first().boundingBox())?.height;

  release();
  await expect(rows(page)).toHaveCount(1);
  await expect(skeletonRows(page)).toHaveCount(0);
  const rowHeight = (await rows(page).first().boundingBox())?.height;
  expect(rowHeight).toBe(skeletonHeight);
});

test("an API error shows an inline message with a retry", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "rss", "Flaky Blog", [{ title: "Back again" }]);

  const fail = (route: Route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "Something went wrong on our side" }),
    });
  await page.route("**/api/v1/posts*", fail);

  await page.goto("/");
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Couldn't load posts");
  await expect(alert).toContainText("Something went wrong on our side");

  await page.unroute("**/api/v1/posts*", fail);
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Back again");
  await expect(alert).toHaveCount(0);
});

test("a post that changes re-renders its own row only", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "rss", "Field Notes", [
    { title: "First", publishedAt: minutesAgo(3) },
    { title: "Second", publishedAt: minutesAgo(2) },
    { title: "Third", publishedAt: minutesAgo(1) },
  ]);

  await page.goto("/");
  const second = rows(page).filter({ hasText: "Second" });
  await expect(second.getByText("Unread", { exact: true })).toHaveCount(1);
  const renders = () =>
    page.evaluate(() => {
      const all = (window as { __renders?: Record<string, number> }).__renders ?? {};
      return Object.fromEntries(Object.entries(all).filter(([part]) => part.startsWith("River")));
    });
  // Let the first load settle before counting.
  await expect
    .poll(async () => {
      const first = JSON.stringify(await renders());
      await page.waitForTimeout(300);
      return first === JSON.stringify(await renders());
    })
    .toBe(true);
  const before = await renders();

  const posts = (await (await page.request.get("/api/v1/posts")).json()) as PostPage;
  const id = posts.items.find((p) => p.title === "Second")?.id;
  expect((await page.request.put(`/api/v1/posts/${id}/read`)).status()).toBe(204);
  // The reader comes back to the tab: the river refreshes.
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));

  await expect(second.getByText("Unread", { exact: true })).toHaveCount(0);
  const after = await renders();
  const changed = Object.keys(after).filter((part) => after[part] !== before[part]);
  expect(changed).toEqual([`RiverRow:${id}`]);
});
