import type { Page } from "@playwright/test";
import type { Folder, PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ida Wells", email: `ida-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** Follows a new feed with `posts` items ("<title> post 1" is oldest). */
async function follow(page: Page, feeds: Feeds, feedTitle: string, posts: number) {
  const name = await feeds.create("rss", feedTitle);
  for (let i = 0; i < posts; i++) {
    await feeds.publish(name, { title: `${feedTitle} post ${i + 1}` });
  }
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

async function createFolder(page: Page, name: string) {
  const res = await page.request.post("/api/v1/folders", { data: { name } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Folder;
}

async function moveToFolder(page: Page, sub: Subscription, folder: Folder) {
  const res = await page.request.patch(`/api/v1/subscriptions/${sub.id}`, {
    data: { folderId: folder.id },
  });
  expect(res.status(), await res.text()).toBe(200);
}

/** The id of the post with this title. */
async function postId(page: Page, title: string) {
  const posts = (await (await page.request.get("/api/v1/posts?limit=100")).json()) as PostPage;
  const post = posts.items.find((p) => p.title === title);
  expect(post, title).toBeDefined();
  return post?.id as string;
}

/** expectAccessible leaves the page phone-sized, where the sidebar is hidden. */
const DESKTOP = { width: 1280, height: 720 };

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const breadcrumb = (page: Page) => page.getByRole("navigation", { name: "Breadcrumb" });
const rows = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");

test("All, Unread and Saved are views with their own URL and breadcrumb", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", 3);
  await page.request.put(`/api/v1/posts/${await postId(page, "Field Notes post 1")}/read`);
  await page.request.put(`/api/v1/posts/${await postId(page, "Field Notes post 2")}/saved`);

  await page.goto("/");
  await expect(rows(page)).toHaveCount(3);

  const nav = sidebar(page);
  await nav.getByRole("link", { name: /^Unread/ }).click();
  await expect(page).toHaveURL("/unread");
  await expect(nav.getByRole("link", { name: "Unread 2 unread" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(breadcrumb(page)).toHaveText("Unread");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Unread posts");
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).filter({ hasText: "Field Notes post 1" })).toHaveCount(0);
  await expectAccessible(page);
  await page.setViewportSize(DESKTOP);

  await nav.getByRole("link", { name: "Saved" }).click();
  await expect(page).toHaveURL("/saved");
  await expect(breadcrumb(page)).toHaveText("Saved");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Field Notes post 2");

  // A view survives a reload.
  await page.reload();
  await expect(breadcrumb(page)).toHaveText("Saved");
  await expect(rows(page)).toHaveCount(1);
  await expectAccessible(page);
});

test("a feed's view lists only its posts", async ({ page, feeds }) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", 2);
  await follow(page, feeds, "Weekly Digest", 1);

  await page.goto("/");
  await expect(rows(page)).toHaveCount(3);
  await sidebar(page)
    .getByRole("link", { name: /^Field Notes/ })
    .click();
  await expect(page).toHaveURL(`/feeds/${notes.feed.id}`);
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).filter({ hasText: "Weekly Digest" })).toHaveCount(0);

  await page.reload();
  await expect(rows(page)).toHaveCount(2);
});

test("folders list their feeds, count their unread posts and have their own view", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const folder = await createFolder(page, "Design");
  const notes = await follow(page, feeds, "Field Notes", 2);
  const digest = await follow(page, feeds, "Weekly Digest", 1);
  await follow(page, feeds, "Loose Leaf", 4);
  await moveToFolder(page, notes, folder);
  await moveToFolder(page, digest, folder);

  await page.goto("/");
  const nav = sidebar(page);
  await expect(nav.getByRole("link", { name: "Design 3 unread" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Loose Leaf 4 unread" })).toBeVisible();
  // Collapsed: its feeds are out of sight until the reader opens it.
  await expect(nav.getByRole("link", { name: /^Field Notes/ })).toBeHidden();
  const toggle = nav.getByRole("button", { name: "Feeds in Design" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Field Notes 2 unread" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Weekly Digest 1 unread" })).toBeVisible();

  await nav.getByRole("link", { name: /^Design/ }).click();
  await expect(page).toHaveURL(`/folders/${folder.id}`);
  await expect(breadcrumb(page)).toHaveText("All/Design");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Design");
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).filter({ hasText: "Loose Leaf" })).toHaveCount(0);
  await expectAccessible(page);
  await page.setViewportSize(DESKTOP);

  // A feed in a folder has the folder as its parent crumb.
  await nav.getByRole("link", { name: /^Field Notes/ }).click();
  await expect(page).toHaveURL(`/feeds/${notes.feed.id}`);
  await expect(breadcrumb(page)).toHaveText("All/Design/Field Notes");
  await breadcrumb(page).getByRole("link", { name: "Design" }).click();
  await expect(page).toHaveURL(`/folders/${folder.id}`);

  await page.reload();
  await expect(breadcrumb(page)).toHaveText("All/Design");
  await expect(rows(page)).toHaveCount(3);
});

test("mark all as read in a feed reports how many and updates every count", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const folder = await createFolder(page, "Design");
  const notes = await follow(page, feeds, "Field Notes", 3);
  await follow(page, feeds, "Weekly Digest", 2);
  await moveToFolder(page, notes, folder);

  await page.goto(`/feeds/${notes.feed.id}`);
  const nav = sidebar(page);
  await nav.getByRole("button", { name: "Feeds in Design" }).click();
  await expect(nav.getByRole("link", { name: "Field Notes 3 unread" })).toBeVisible();

  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Marked 3 posts as read" }),
  ).toBeVisible();

  await expect(nav.getByRole("link", { name: "Field Notes", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Design", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Unread 2 unread" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Weekly Digest 2 unread" })).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).getByText("Unread", { exact: true })).toHaveCount(0);

  // The Unread view no longer lists them.
  await nav.getByRole("link", { name: /^Unread/ }).click();
  await expect(rows(page)).toHaveCount(2);
});

test("mark all as read works in a folder and in the whole river", async ({ page, feeds }) => {
  await signUp(page);
  const folder = await createFolder(page, "Design");
  const notes = await follow(page, feeds, "Field Notes", 2);
  await follow(page, feeds, "Weekly Digest", 2);
  await moveToFolder(page, notes, folder);

  await page.goto(`/folders/${folder.id}`);
  const nav = sidebar(page);
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Marked 2 posts as read" }),
  ).toBeVisible();
  await expect(nav.getByRole("link", { name: "Design", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Unread 2 unread" })).toBeVisible();

  await page.goto("/unread");
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Marked 2 posts as read" }),
  ).toBeVisible();
  await expect(nav.getByRole("link", { name: "Unread", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Weekly Digest", exact: true })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("No unread posts.");
});

test("a failed mark all as read says so and changes nothing", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", 2);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(2);

  const url = "**/api/v1/posts/mark-read";
  await page.route(url, (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ error: "Something went wrong on our side" }),
    }),
  );
  const button = page.getByRole("button", { name: "Mark all as read" });
  await button.click();
  const alert = page.getByRole("banner").getByRole("alert");
  await expect(alert).toContainText("Couldn't mark posts as read");
  await expect(sidebar(page).getByRole("link", { name: "Unread 2 unread" })).toBeVisible();

  // It works on a second try, and the report leaves after a few seconds.
  await page.unroute(url);
  await button.click();
  await expect(alert).toHaveCount(0);
  const report = page.getByRole("banner").getByRole("status");
  await expect(report).toHaveText("Marked 2 posts as read");
  await expect(report).toHaveText("", { timeout: 8000 });
});

test("saved posts from an unfollowed blog stay in Saved", async ({ page, feeds }) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", 2);
  await follow(page, feeds, "Weekly Digest", 1);
  const saved = await postId(page, "Field Notes post 2");
  await page.request.put(`/api/v1/posts/${saved}/saved`);
  const res = await page.request.delete(`/api/v1/subscriptions/${notes.id}`);
  expect(res.status()).toBe(204);

  await page.goto("/saved");
  await expect(rows(page)).toHaveCount(1);
  const row = rows(page).first();
  await expect(row).toContainText("Field Notes post 2");
  // Named by the feed itself, now that no subscription names it.
  await expect(row.getByText("Field Notes", { exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: "Field Notes post 2" })).toHaveAttribute(
    "href",
    `/posts/${saved}`,
  );
  // Nothing to mark in Saved.
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);

  // Still readable: it opens in the reading view.
  await row.getByRole("link", { name: "Field Notes post 2" }).click();
  await expect(page).toHaveURL(`/posts/${saved}`);
  await expect(page.getByRole("heading", { level: 1, name: "Field Notes post 2" })).toBeVisible();
  await expect(page.getByRole("article").getByText("Field Notes", { exact: true })).toBeVisible();
});

test("on a phone the header's controls don't overlap and the report is visible", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const folder = await createFolder(page, "Design and typography, the long reads");
  const notes = await follow(page, feeds, "A rather long blog name about design systems", 3);
  await moveToFolder(page, notes, folder);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/feeds/${notes.feed.id}`);

  const markAll = page.getByRole("button", { name: "Mark all as read" });
  const markBox = await markAll.boundingBox();
  const menuBox = await page.getByRole("button", { name: "Open menu" }).boundingBox();
  const searchBox = await page.getByRole("link", { name: "Search" }).boundingBox();
  const crumbsBox = await breadcrumb(page).boundingBox();
  if (!markBox || !menuBox || !searchBox || !crumbsBox)
    throw new Error("a header control has no box");
  expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(crumbsBox.x);
  expect(crumbsBox.x + crumbsBox.width).toBeLessThanOrEqual(markBox.x);
  expect(markBox.x + markBox.width).toBeLessThanOrEqual(searchBox.x);
  expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(390);

  await markAll.click();
  const report = page.getByRole("banner").getByRole("status");
  await expect(report).toHaveText("Marked 3 posts as read");
  // All of it, not cut off.
  expect(await report.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(report).toBeInViewport({ ratio: 1 });
});
