import type { Page } from "@playwright/test";
import type { Folder, Subscription } from "@repo/api-types";
import { expect, type FeedItem, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ida Wells", email: `ida-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function follow(page: Page, feeds: Feeds, title: string, items: FeedItem[]) {
  const name = await feeds.create("json", title);
  for (const item of items) await feeds.publish(name, item);
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

async function folderWith(page: Page, name: string, sub: Subscription) {
  const res = await page.request.post("/api/v1/folders", { data: { name } });
  expect(res.status(), await res.text()).toBe(201);
  const folder = (await res.json()) as Folder;
  const moved = await page.request.patch(`/api/v1/subscriptions/${sub.id}`, {
    data: { folderId: folder.id },
  });
  expect(moved.status(), await moved.text()).toBe(200);
  return folder;
}

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 720 };

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const breadcrumb = (page: Page) => page.getByRole("navigation", { name: "Breadcrumb" });
const scope = (page: Page) => page.getByRole("main").getByRole("combobox", { name: "Search in" });
const rows = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");
/** The one search box on screen: the sidebar's, or the page's own on a phone. */
const box = (page: Page) => page.getByRole("searchbox").filter({ visible: true });

async function search(page: Page, query: string) {
  await box(page).fill(query);
  await box(page).press("Enter");
}

test("a phrase and an excluded word find the right posts, at a URL that survives a reload", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", [
    { title: "The slow web is back" },
    { title: "Slow web, now with trackers" },
    { title: "A web that is slow" },
    { title: "Baking bread" },
  ]);

  await page.goto("/");
  await expect(rows(page)).toHaveCount(4);
  await search(page, '"slow web" -trackers');

  await expect(page).toHaveURL("/search?q=%22slow+web%22+-trackers");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("The slow web is back");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    'Search results for "slow web" -trackers',
  );
  await expect(breadcrumb(page)).toHaveText("Search");
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);

  await page.reload();
  await expect(box(page)).toHaveValue('"slow web" -trackers');
  await expect(rows(page)).toHaveCount(1);
  await expectAccessible(page);

  // Back goes to the view the search started from, with an empty box.
  await page.setViewportSize(DESKTOP);
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(rows(page)).toHaveCount(4);
  await expect(box(page)).toHaveValue("");
});

test("searching inside a feed or folder covers only it, until the reader widens it", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", [
    { title: "Tea in the field" },
    { title: "Coffee in the field" },
  ]);
  const digest = await follow(page, feeds, "Weekly Digest", [{ title: "Tea of the week" }]);
  await follow(page, feeds, "Loose Leaf", [{ title: "Loose tea" }]);
  const folder = await folderWith(page, "Drinks", notes);

  await page.goto("/");
  await sidebar(page)
    .getByRole("link", { name: /^Weekly Digest/ })
    .click();
  await expect(page.getByRole("searchbox", { name: "Search Weekly Digest" })).toBeVisible();
  await search(page, "tea");
  await expect(page).toHaveURL(`/search?q=tea&feedId=${digest.feed.id}`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Tea of the week");
  await expect(breadcrumb(page)).toHaveText("All/Weekly Digest/Search");
  await expect(scope(page)).toHaveValue(`feedId=${digest.feed.id}`);

  // Widen it to every blog, then narrow it to the folder, without retyping.
  await scope(page).selectOption("All blogs");
  await expect(page).toHaveURL("/search?q=tea");
  await expect(rows(page)).toHaveCount(3);
  await scope(page).selectOption("Drinks");
  await expect(page).toHaveURL(`/search?q=tea&folderId=${folder.id}`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Tea in the field");
  await expect(breadcrumb(page)).toHaveText("All/Drinks/Search");

  // A new search stays in the folder, and so does one started in its view.
  await search(page, "field");
  await expect(page).toHaveURL(`/search?q=field&folderId=${folder.id}`);
  await expect(rows(page)).toHaveCount(2);
  await breadcrumb(page).getByRole("link", { name: "Drinks" }).click();
  await expect(page).toHaveURL(`/folders/${folder.id}`);
  await search(page, "coffee");
  await expect(page).toHaveURL(`/search?q=coffee&folderId=${folder.id}`);
  await expect(rows(page)).toHaveCount(1);
});

test("a search with no matches says so, and a narrowed one offers every blog", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", [{ title: "Baking bread" }]);
  await follow(page, feeds, "Loose Leaf", [{ title: "Loose tea" }]);

  await page.goto(`/feeds/${notes.feed.id}`);
  await search(page, "tea");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "No posts in Field Notes match" })).toBeVisible();
  await expectAccessible(page);
  await page.setViewportSize(DESKTOP);
  await main.getByRole("link", { name: "Search all blogs" }).click();
  await expect(page).toHaveURL("/search?q=tea");
  await expect(rows(page)).toHaveCount(1);

  await search(page, "marmalade");
  await expect(main.getByRole("heading", { name: "No posts match" })).toBeVisible();
  await expect(
    main.getByRole("status").filter({ hasText: "No posts match marmalade" }),
  ).toHaveCount(1);
  await expect(main.getByRole("link", { name: "Search all blogs" })).toHaveCount(0);
});

test("results load more as the reader scrolls", async ({ page, feeds }) => {
  await signUp(page);
  await follow(
    page,
    feeds,
    "Field Notes",
    Array.from({ length: 35 }, (_, i) => ({ title: `Tea note ${i + 1}` })),
  );
  await page.goto("/search?q=tea");
  await expect(rows(page)).toHaveCount(30);
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(rows(page)).toHaveCount(35);
});

test("on a phone the header opens search, scoped to the view on screen", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", [{ title: "Tea in the field" }]);
  await follow(page, feeds, "Loose Leaf", [{ title: "Loose tea" }]);
  await page.setViewportSize(PHONE);
  await page.goto(`/feeds/${notes.feed.id}`);

  await page.getByRole("banner").getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL(`/search?feedId=${notes.feed.id}`);
  await expect(box(page)).toBeFocused();
  // Nothing typed yet: what search understands, not "no results".
  await expect(page.getByRole("main")).toContainText("exact phrase");
  await expectAccessible(page);

  await search(page, "tea");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Tea in the field");
});
