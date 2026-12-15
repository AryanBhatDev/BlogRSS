import type { Page } from "@playwright/test";
import type { Folder, Subscription } from "@repo/api-types";
import { expect, test } from "./fixtures";
import { FEEDS_ORIGIN } from "./ports";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const rows = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");
const dialog = (page: Page) => page.getByRole("dialog", { name: "Add blog" });

/** Marks the document, so a test can tell the page never reloaded. */
async function markDocument(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
  });
}
async function expectSameDocument(page: Page) {
  expect(
    await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument),
  ).toBe(true);
}

test("a reader with no blogs sees an empty state whose action opens Add blog", async ({
  page,
  expectAccessible,
}) => {
  await signUp(page);
  await page.goto("/");

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Follow your first blog" })).toBeVisible();
  // Nothing to mark yet.
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
  await expectAccessible(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await main.getByRole("button", { name: "Add blog" }).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByLabel("Website or feed address")).toBeFocused();
  await expectAccessible(page);

  // Escape closes it and puts focus back on the action that opened it.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(main.getByRole("button", { name: "Add blog" })).toBeFocused();
});

test("adding a blog by its website shows it in the sidebar and its posts in the river, without a reload", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const name = await feeds.create("atom", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers" });

  await page.goto("/");
  await markDocument(page);
  await page.getByRole("main").getByRole("button", { name: "Add blog" }).click();
  await dialog(page).getByLabel("Website or feed address").fill(`${FEEDS_ORIGIN}/sites/${name}`);
  await dialog(page).getByRole("button", { name: "Add blog" }).click();

  await expect(dialog(page)).toBeHidden();
  await expect(sidebar(page).getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Pressing flowers");
  await expectSameDocument(page);
});

test("adding a blog by its feed address, with a folder and a title of its own", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const folderRes = await page.request.post("/api/v1/folders", { data: { name: "Gardening" } });
  expect(folderRes.status()).toBe(201);
  const folder = (await folderRes.json()) as Folder;
  const name = await feeds.create("rss", "slow web");
  await feeds.publish(name, { title: "Compost, slowly" });

  await page.goto("/");
  await markDocument(page);
  // The header's action works from any view.
  await page.getByRole("banner").getByRole("button", { name: "Add blog" }).click();
  const form = dialog(page);
  await form.getByLabel("Website or feed address").fill(feeds.url(name));
  await form.getByLabel("Folder").selectOption({ label: "Gardening" });
  await form.getByLabel("Title").fill("The Slow Web");
  await form.getByRole("button", { name: "Add blog" }).click();

  await expect(form).toBeHidden();
  await expect(sidebar(page).getByRole("link", { name: /^The Slow Web/ })).toBeVisible();
  await expect(rows(page).first()).toContainText("Compost, slowly");
  await expectSameDocument(page);

  const subs = (await (await page.request.get("/api/v1/subscriptions")).json()) as Subscription[];
  expect(subs.map((s) => [s.title, s.folderId])).toEqual([["The Slow Web", folder.id]]);
});

test("adding a blog already followed just shows it", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("json", "Weekly Digest");
  // In a folder, which starts collapsed in the sidebar.
  const folder = (await (
    await page.request.post("/api/v1/folders", { data: { name: "News" } })
  ).json()) as Folder;
  const res = await page.request.post("/api/v1/subscriptions", {
    data: { url: feeds.url(name), folderId: folder.id },
  });
  const sub = (await res.json()) as Subscription;

  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Add blog" }).click();
  await dialog(page).getByLabel("Website or feed address").fill(feeds.url(name));
  await dialog(page).getByRole("button", { name: "Add blog" }).click();

  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(`/feeds/${sub.feed.id}`);
  const links = sidebar(page).getByRole("link", { name: /^Weekly Digest/ });
  await expect(links).toHaveCount(1);
  await expect(links).toBeVisible();
  await expect(links).toHaveAttribute("aria-current", "page");
});

test("discovery errors from the API show inline in the dialog", async ({
  page,
  expectAccessible,
}) => {
  await signUp(page);
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Add blog" }).click();

  const address = dialog(page).getByLabel("Website or feed address");
  // A page with no feed on it.
  await address.fill(`${FEEDS_ORIGIN}/health`);
  await dialog(page).getByRole("button", { name: "Add blog" }).click();

  await expect(dialog(page).getByRole("alert")).toHaveText(
    "No RSS, Atom or JSON feed was found at that address",
  );
  await expect(address).toHaveAttribute("aria-invalid", "true");
  await expect(address).toHaveValue(`${FEEDS_ORIGIN}/health`);
  await expectAccessible(page);

  // Editing the address clears the message.
  await address.fill(`${FEEDS_ORIGIN}/sites/nothing-here`);
  await expect(dialog(page).getByRole("alert")).toBeHidden();
  await expect(address).not.toHaveAttribute("aria-invalid", "true");
});

test("a site that can't be reached, isn't public or is too slow says which", async ({ page }) => {
  test.setTimeout(60_000);
  await signUp(page);
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Add blog" }).click();
  const address = dialog(page).getByLabel("Website or feed address");
  const submit = dialog(page).getByRole("button", { name: "Add blog" });
  const alert = dialog(page).getByRole("alert");

  // Nothing listens on port 1.
  await address.fill("http://127.0.0.1:1/");
  await submit.click();
  await expect(alert).toHaveText("Could not load that address");

  // The e2e API allows private addresses, so answer this one as production would.
  await page.route("**/api/v1/subscriptions", (route) =>
    route.fulfill({ status: 422, json: { error: "That address is not on the public internet" } }),
  );
  await address.fill("http://192.168.1.1/");
  await submit.click();
  await expect(alert).toHaveText("That address is not on the public internet");
  await page.unroute("**/api/v1/subscriptions");

  // The API gives a silent site 15 seconds; the dialog explains the wait.
  await address.fill(`${FEEDS_ORIGIN}/slow/site`);
  await submit.click();
  await expect(dialog(page).getByRole("status")).toContainText("Still waiting for the site");
  await expect(alert).toHaveText("The site took too long to respond", { timeout: 30_000 });
});

test("cancelling while a blog is being looked up leaves nothing behind", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Add blog" }).click();
  await dialog(page).getByLabel("Website or feed address").fill(`${FEEDS_ORIGIN}/slow/site`);
  await dialog(page).getByRole("button", { name: "Add blog" }).click();
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole("main").getByRole("button", { name: "Add blog" }).click();
  await expect(dialog(page).getByLabel("Website or feed address")).toHaveValue("");
  await dialog(page).getByRole("button", { name: "Add blog" }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText("Enter a website or feed address");
});

test("long addresses, errors and folder names stay inside the dialog on a small phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signUp(page);
  await page.request.post("/api/v1/folders", {
    data: { name: "Landschaftsarchitektur, Gartenbau und angrenzende Wissenschaften im Überblick" },
  });
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Add blog" }).click();
  const url = `${FEEDS_ORIGIN}/health?utm_source=newsletter&ref=${"archive-2026-".repeat(30)}`;
  await dialog(page).getByLabel("Website or feed address").fill(url);
  await dialog(page).getByLabel("Folder").selectOption({ index: 1 });
  await dialog(page).getByRole("button", { name: "Add blog" }).click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();

  const { scrollWidth, clientWidth } = await dialog(page).evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(scrollWidth).toBe(clientWidth);
  await expect(dialog(page).getByRole("button", { name: "Cancel" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
