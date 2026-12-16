import type { Page } from "@playwright/test";
import type { Subscription } from "@repo/api-types";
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
async function follow(page: Page, feeds: Feeds, feedTitle: string, posts = 1) {
  const name = await feeds.create("rss", feedTitle);
  for (let i = 0; i < posts; i++) {
    await feeds.publish(name, { title: `${feedTitle} post ${i + 1}` });
  }
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const list = (page: Page) => page.getByRole("main").getByRole("list", { name: "Subscriptions" });
const row = (page: Page, title: string) =>
  list(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: title }) });

test("renaming a subscription and resetting it updates the sidebar without a reload", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", 2);

  await page.goto("/subscriptions");
  await expect(page.getByRole("heading", { level: 1, name: "Subscriptions" })).toBeAttached();

  await row(page, "Field Notes").getByRole("button", { name: "Actions for Field Notes" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const input = page.getByRole("textbox", { name: "Name" });
  await expect(input).toBeFocused();
  await input.fill("Notes from the field");
  await input.press("Enter");

  await expect(row(page, "Notes from the field")).toBeVisible();
  await expect(
    sidebar(page).getByRole("link", { name: "Notes from the field 2 unread" }),
  ).toBeVisible();

  await row(page, "Notes from the field")
    .getByRole("button", { name: "Actions for Notes from the field" })
    .click();
  await page.getByRole("menuitem", { name: "Reset name to Field Notes" }).click();
  await expect(row(page, "Field Notes")).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 2 unread" })).toBeVisible();

  // Escape leaves the name as it was.
  await row(page, "Field Notes").getByRole("button", { name: "Actions for Field Notes" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Never mind");
  await page.keyboard.press("Escape");
  await expect(row(page, "Field Notes")).toBeVisible();
  await expect(page.getByRole("button", { name: "Actions for Field Notes" })).toBeFocused();

  await page.reload();
  await expect(row(page, "Field Notes")).toBeVisible();
});

test("an actions menu reopened while it is still closing stays open", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await page.goto("/subscriptions");
  const trigger = page.getByRole("button", { name: "Actions for Field Notes" });
  await trigger.click();
  await page.getByRole("menuitem", { name: "Rename" }).waitFor();
  await trigger.click();
  await trigger.click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("a chosen colour shows everywhere the feed appears", async ({ page, feeds }) => {
  await signUp(page);
  const sub = await follow(page, feeds, "Field Notes");
  const before = sub.color;
  const [chosen, label] = before === "violet" ? ["teal", "Teal"] : ["violet", "Violet"];

  await page.goto("/subscriptions");
  await row(page, "Field Notes").getByRole("button", { name: "Colour of Field Notes" }).click();
  const picker = page.getByRole("radiogroup", { name: "Colour" });
  // Every colour is named in text, not only shown.
  for (const name of [
    "Red",
    "Orange",
    "Amber",
    "Lime",
    "Green",
    "Teal",
    "Cyan",
    "Blue",
    "Violet",
    "Pink",
  ]) {
    await expect(picker.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(picker.getByRole("radio")).toHaveCount(10);
  await expect(picker.locator(`input[value="${before}"]`)).toBeChecked();

  await picker.getByText(label, { exact: true }).click();
  await expect(picker.getByRole("radio", { name: label })).toBeChecked();
  const dot = `[data-feed-color="${chosen}"]`;
  await expect(row(page, "Field Notes").locator(dot)).toBeVisible();
  await expect(
    sidebar(page)
      .getByRole("link", { name: /Field Notes/ })
      .locator(dot),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await sidebar(page).getByRole("link", { name: /^All/ }).click();
  const post = page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");
  await expect(post.locator(dot)).toBeVisible();

  await page.reload();
  await expect(post.locator(dot)).toBeVisible();
});

test("the colour picker follows quick arrow keys and keeps the last colour", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const sub = await follow(page, feeds, "Field Notes");
  await page.request.patch(`/api/v1/subscriptions/${sub.id}`, { data: { color: "orange" } });
  await page.goto("/subscriptions");
  await row(page, "Field Notes")
    .getByRole("button", { name: "Colour of Field Notes" })
    .press("Enter");
  await expect(page.getByRole("radio", { name: "Orange" })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Green" })).toBeChecked();
  await expect(sidebar(page).locator('[data-feed-color="green"]')).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(row(page, "Field Notes").locator('[data-feed-color="green"]')).toBeVisible();
});

test("unsubscribing asks first, then removes the blog everywhere", async ({ page, feeds }) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  await follow(page, feeds, "Weekly Digest");
  await page.goto("/subscriptions");

  const trigger = page.getByRole("button", { name: "Actions for Field Notes" });
  const dialog = page.getByRole("alertdialog", { name: "Unsubscribe from Field Notes" });
  await trigger.click();
  await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(row(page, "Field Notes")).toBeVisible();

  // A failure is explained in the dialog, which stays open.
  await page.route("**/api/v1/subscriptions/*", (route) => route.abort(), { times: 1 });
  await trigger.click();
  await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
  const confirm = dialog.getByRole("button", { name: "Unsubscribe" });
  await confirm.click();
  await expect(dialog.getByRole("alert")).toBeVisible();

  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, "Field Notes")).toHaveCount(0);
  await expect(sidebar(page).getByRole("link", { name: /Field Notes/ })).toHaveCount(0);
  await expect(row(page, "Weekly Digest")).toBeVisible();

  await page.getByRole("button", { name: "Actions for Weekly Digest" }).click();
  await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Unsubscribe" }).click();
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Follow your first blog" }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Follow your first blog" }),
  ).toBeVisible();
});

test("each feed shows when it last updated, why it failed, or that it's being fetched", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  // Waits for the API's scraper, which looks for due feeds every 30 seconds.
  test.setTimeout(120_000);
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  const broken = `missing-${Date.now()}.rss`;
  const opml = `<?xml version="1.0"?><opml version="2.0"><head/><body>
    <outline type="rss" text="Gone Blog" xmlUrl="${feeds.url(broken)}"/>
    <outline type="rss" text="Slow Blog" xmlUrl="${new URL(`/slow/${Date.now()}`, feeds.url("x"))}"/>
  </body></opml>`;
  const res = await page.request.post("/api/v1/opml", {
    data: opml,
    headers: { "Content-Type": "text/x-opml" },
  });
  expect(res.status(), await res.text()).toBe(200);

  await page.goto("/subscriptions");
  await expect(row(page, "Field Notes")).toContainText("Updated just now");
  await expect(row(page, "Slow Blog")).toContainText("Fetching…");
  // The page finds out by itself, without a reload.
  await expect(row(page, "Gone Blog")).toContainText(/Last update failed .*404/, {
    timeout: 80_000,
  });
  await expectAccessible(page);
});

test("a feed that stops working says when it last worked", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("rss", "Field Notes");
  await feeds.publish(name, { title: "Field Notes post 1" });
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);

  await page.goto("/subscriptions");
  await expect(row(page, "Field Notes")).toContainText("Updated just now");
  await feeds.fail(name);
  // The API fetches every feed each second in this build.
  await expect(async () => {
    await page.reload();
    await expect(row(page, "Field Notes")).toContainText(
      /Last update failed .*500.*Last worked just now/,
      { timeout: 1_000 },
    );
  }).toPass({ timeout: 30_000 });
});

test("the sidebar links to the page, and its menu, picker and dialog are accessible", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes");
  const long =
    "The Extraordinarily Long Name Of A Blog That Never Learned When To Stop Talking About Itself";
  const sub = await follow(page, feeds, "Long");
  await page.request.patch(`/api/v1/subscriptions/${sub.id}`, { data: { title: long } });

  await page.goto("/");
  await sidebar(page).getByRole("link", { name: "Manage subscriptions" }).click();
  await expect(page).toHaveURL(/\/subscriptions$/);
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }).getByText("Subscriptions"),
  ).toHaveAttribute("aria-current", "page");
  await expect(row(page, long)).toBeVisible();

  await page.getByRole("button", { name: `Actions for ${long}` }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.waitForTimeout(250);
  await expectAccessible(page);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Colour of Field Notes" }).click();
  await expect(page.getByRole("radiogroup", { name: "Colour" })).toBeVisible();
  await page.waitForTimeout(250);
  await expectAccessible(page);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: `Actions for ${long}` }).click();
  await page.getByRole("menuitem", { name: "Unsubscribe" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.waitForTimeout(300);
  await expectAccessible(page);
});
