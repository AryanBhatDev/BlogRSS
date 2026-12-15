import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import type { Folder, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";
import { FEEDS_ORIGIN } from "./ports";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function newFeed(feeds: Feeds, title: string) {
  const name = await feeds.create("rss", title);
  await feeds.publish(name, { title: `The latest from ${title}` });
  return feeds.url(name);
}

const section = (page: Page) => page.getByRole("region", { name: "Import and export" });
const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });

/** Picks a file the way a reader does: the button opens the file dialog. */
async function importFile(page: Page, name: string, text: string) {
  const dialog = page.waitForEvent("filechooser");
  await section(page).getByRole("button", { name: "Import" }).click();
  await (await dialog).setFiles({ name, mimeType: "", buffer: Buffer.from(text) });
}

/** The reader's blogs as "folder / title address", from the API. */
async function library(page: Page) {
  const [subs, folders] = (await Promise.all(
    ["subscriptions", "folders"].map(async (path) =>
      (await page.request.get(`/api/v1/${path}`)).json(),
    ),
  )) as [Subscription[], Folder[]];
  const folderName = (id: string | null) => folders.find((f) => f.id === id)?.name ?? "-";
  return subs.map((s) => `${folderName(s.folderId)} / ${s.title} ${s.feed.url}`).sort();
}

test("importing a file adds its folders and blogs without a reload, and says how many", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await newFeed(feeds, "Field Notes");
  const digest = await newFeed(feeds, "Weekly Digest");
  await page.goto("/settings");

  // Hold the answer, to see what the reader sees while it runs.
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/opml", async (route) => {
    await held;
    await route.continue();
  });
  await importFile(
    page,
    "feedly.xml",
    `<?xml version="1.0"?><opml version="1.0"><head/><body>
      <outline text="Garden &amp; kitchen"><outline type="rss" text="Field Notes" xmlUrl="${notes}"/></outline>
      <outline type="rss" text="Weekly Digest" xmlUrl="${digest}"/>
      <outline type="rss" text="Slow Blog" xmlUrl="${FEEDS_ORIGIN}/slow/${Date.now()}"/>
      <outline type="rss" text="Not a blog" xmlUrl="ftp://example.com/feed"/>
    </body></opml>`,
  );
  const button = section(page).getByRole("button", { name: "Import" });
  await expect(button).toHaveAttribute("aria-busy", "true");
  answer();

  const report = section(page).getByRole("status");
  await expect(report).toContainText("Imported 3 blogs");
  await expect(report).toContainText("Skipped 1");
  await expect(button).not.toHaveAttribute("aria-busy");

  const nav = sidebar(page);
  await expect(nav.getByRole("link", { name: "Garden & kitchen" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Slow Blog" })).toBeVisible();
  await nav.getByRole("button", { name: "Feeds in Garden & kitchen" }).click();
  // Once BlogRSS has read the blogs, their posts are counted too.
  await expect(nav.getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(nav.getByRole("link", { name: "Weekly Digest 1 unread" })).toBeVisible({
    timeout: 15_000,
  });
  await expectAccessible(page);

  // Not read yet: it says so instead of looking empty.
  await page.setViewportSize({ width: 1440, height: 900 });
  await nav.getByRole("link", { name: "Manage subscriptions" }).click();
  await expect(
    page.getByRole("main").getByRole("listitem").filter({ hasText: "Slow Blog" }),
  ).toContainText("Fetching…");
});

test("a file that isn't a subscription list shows the API's error, and another can be tried", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await newFeed(feeds, "Field Notes");
  await page.goto("/settings");

  await importFile(page, "holiday.opml", "<html>No feeds here</html>");
  const error = section(page).getByRole("alert");
  await expect(error).toHaveText("That file is not a valid OPML subscription list");
  await expectAccessible(page);

  // The same file name again, put right.
  await importFile(
    page,
    "holiday.opml",
    `<opml version="2.0"><body><outline text="Field Notes" xmlUrl="${notes}"/></body></opml>`,
  );
  await expect(section(page).getByRole("status")).toHaveText(/^Imported 1 blog\./);
  await expect(error).toHaveCount(0);

  await importFile(page, "empty.opml", `<opml version="2.0"><body></body></opml>`);
  await expect(section(page).getByRole("status")).toHaveText("That file has no blogs in it.");
});

test("an exported file brings the same blogs and folders into another account", async ({
  page,
  feeds,
  browser,
}) => {
  await signUp(page);
  const folder = (await (
    await page.request.post("/api/v1/folders", { data: { name: "Garden & <kitchen>" } })
  ).json()) as Folder;
  for (const [feed, body] of [
    ["Field Notes", { folderId: folder.id, title: "Ada’s “favourite” 🌱" }],
    ["Weekly Digest", { folderId: folder.id }],
    ["Slow Web", {}],
  ] as const) {
    const url = await newFeed(feeds, feed);
    const res = await page.request.post("/api/v1/subscriptions", { data: { url, ...body } });
    expect(res.status(), await res.text()).toBe(201);
  }
  const before = await library(page);
  expect(before).toHaveLength(3);

  await page.goto("/settings");
  // The access token has expired since the page opened.
  await page.context().clearCookies({ name: "blogrss_access" });
  const downloading = page.waitForEvent("download");
  await section(page).getByRole("button", { name: "Export" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("blogrss-subscriptions.opml");
  const file = await readFile(await download.path(), "utf8");

  const context = await browser.newContext();
  const other = await context.newPage();
  await signUp(other);
  expect(await library(other)).toEqual([]);
  await other.goto("/settings");
  await importFile(other, "blogrss-subscriptions.opml", file);
  await expect(section(other).getByRole("status")).toContainText("Imported 3 blogs");
  expect(await library(other)).toEqual(before);
  await context.close();
});

test("an export that fails says so", async ({ page }) => {
  await signUp(page);
  await page.goto("/settings");
  await page.route("**/api/v1/opml", (route) => route.abort());
  await section(page).getByRole("button", { name: "Export" }).click();
  await expect(section(page).getByRole("alert")).toContainText("Couldn't reach BlogRSS");
});
