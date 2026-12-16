import type { Page } from "@playwright/test";
import type { Folder, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `grace-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function createFolder(page: Page, name: string) {
  const res = await page.request.post("/api/v1/folders", { data: { name } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Folder;
}

/** Follows a new feed with one post, "<title> post", in a folder if given. */
async function follow(page: Page, feeds: Feeds, title: string, folder?: Folder) {
  const name = await feeds.create("rss", title);
  await feeds.publish(name, { title: `${title} post` });
  const res = await page.request.post("/api/v1/subscriptions", {
    data: { url: feeds.url(name), ...(folder && { folderId: folder.id }) },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const main = (page: Page) => page.getByRole("main");
const list = (page: Page) => main(page).getByRole("list", { name: "Subscriptions" });
const heading = (page: Page, name: string) =>
  list(page).getByRole("heading", { level: 2, name, exact: true });
const actions = (page: Page, name: string) =>
  page.getByRole("button", { name: `Actions for ${name}`, exact: true });

/** The list's headings and blogs, top to bottom: which blogs are in which folder. */
async function outline(page: Page) {
  return list(page)
    .getByRole("listitem")
    .evaluateAll((items) =>
      items.map((li) => {
        const h = li.querySelector("h2");
        return h ? `# ${h.textContent}` : li.querySelector("a")?.textContent;
      }),
    );
}

async function choose(page: Page, name: string, item: string) {
  await actions(page, name).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

test("creating a folder shows it in the sidebar, and a taken name is explained inline", async ({
  page,
}) => {
  await signUp(page);
  await createFolder(page, "Design");
  await page.goto("/subscriptions");

  const newFolder = main(page).getByRole("button", { name: "New folder" });
  await newFolder.click();
  const input = main(page).getByRole("textbox", { name: "Folder name" });
  await expect(input).toBeFocused();
  await input.fill("Design");
  await input.press("Enter");
  await expect(main(page).getByRole("alert")).toHaveText(
    "You already have a folder with that name",
  );
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");

  await input.fill("  Cooking ");
  await main(page).getByRole("button", { name: "Create" }).click();
  await expect(input).toHaveCount(0);
  await expect(newFolder).toBeFocused();
  await expect(sidebar(page).getByRole("link", { name: "Cooking" })).toBeVisible();
  expect(await outline(page)).toEqual(["# Cooking", "# Design"]);

  // Escape leaves without creating anything.
  await newFolder.click();
  await input.fill("Never mind");
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(newFolder).toBeFocused();

  await page.reload();
  expect(await outline(page)).toEqual(["# Cooking", "# Design"]);
});

test("renaming a folder updates the sidebar, and a taken name is explained inline", async ({
  page,
}) => {
  await signUp(page);
  await createFolder(page, "Design");
  await createFolder(page, "News");
  await page.goto("/subscriptions");

  await choose(page, "Design", "Rename");
  const input = main(page).getByRole("textbox", { name: "Folder name" });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Design");
  await input.fill("News");
  await input.press("Enter");
  await expect(main(page).getByRole("alert")).toHaveText(
    "You already have a folder with that name",
  );
  await expect(sidebar(page).getByRole("link", { name: "Design" })).toBeVisible();

  await input.fill("Typography");
  await input.press("Enter");
  await expect(heading(page, "Typography")).toBeVisible();
  await expect(actions(page, "Typography")).toBeFocused();
  await expect(sidebar(page).getByRole("link", { name: "Typography" })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "Design" })).toHaveCount(0);
  expect(await outline(page)).toEqual(["# News", "# Typography"]);

  await page.reload();
  await expect(heading(page, "Typography")).toBeVisible();
});

test("deleting a folder asks first, then keeps its blogs at the top level", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const design = await createFolder(page, "Design");
  await createFolder(page, "News");
  await follow(page, feeds, "Field Notes", design);
  await follow(page, feeds, "Weekly Digest");
  await page.goto("/subscriptions");
  expect(await outline(page)).toEqual([
    "# Design",
    "Field Notes",
    "# News",
    "# No folder",
    "Weekly Digest",
  ]);

  const dialog = page.getByRole("alertdialog", { name: "Delete the folder Design" });
  await choose(page, "Design", "Delete folder");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(actions(page, "Design")).toBeFocused();
  await expect(heading(page, "Design")).toBeVisible();

  // A failure is explained in the dialog, which stays open.
  await page.route("**/api/v1/folders/*", (route) => route.abort(), { times: 1 });
  await choose(page, "Design", "Delete folder");
  await dialog.getByRole("button", { name: "Delete folder" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();

  await dialog.getByRole("button", { name: "Delete folder" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(heading(page, "Design")).toHaveCount(0);
  await expect(sidebar(page).getByRole("link", { name: "Design" })).toHaveCount(0);
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible();
  await expect
    .poll(() => outline(page))
    .toEqual(["# News", "# No folder", "Field Notes", "Weekly Digest"]);

  // With no folders left there is nothing to group by.
  await choose(page, "News", "Delete folder");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete folder" }).click();
  await expect.poll(() => outline(page)).toEqual(["Field Notes", "Weekly Digest"]);

  await page.reload();
  expect(await outline(page)).toEqual(["Field Notes", "Weekly Digest"]);
});

test("moving a blog between folders and the top level updates the sidebar and the folder views", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const design = await createFolder(page, "Design");
  const news = await createFolder(page, "News");
  await follow(page, feeds, "Field Notes", design);
  await follow(page, feeds, "Weekly Digest", design);

  // Look at both folder views first, so they have something old to show.
  const posts = main(page).getByRole("list", { name: "Posts" }).getByRole("listitem");
  await page.goto(`/folders/${design.id}`);
  await expect(posts).toHaveCount(2);
  await sidebar(page).getByRole("link", { name: "News" }).click();
  await expect(main(page).getByText("No posts here yet.")).toBeVisible();
  await sidebar(page).getByRole("link", { name: "Manage subscriptions" }).click();

  const move = async (blog: string, to: string) => {
    await choose(page, blog, "Move to folder");
    await page.getByRole("menuitemradio", { name: to, exact: true }).click();
  };
  await choose(page, "Field Notes", "Move to folder");
  await expect(page.getByRole("menuitemradio", { name: "Design" })).toBeChecked();
  await page.getByRole("menuitemradio", { name: "News" }).click();
  await expect
    .poll(() => outline(page))
    .toEqual(["# Design", "Weekly Digest", "# News", "Field Notes"]);
  await expect(actions(page, "Field Notes")).toBeFocused();
  await expect(main(page).getByRole("status").filter({ hasText: "Moved" })).toHaveText(
    "Moved Field Notes to News",
  );
  await expect(sidebar(page).getByRole("link", { name: "News 1 unread" })).toBeVisible();
  // The folder it went to opens, to show it there.
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "Design 1 unread" })).toBeVisible();

  await sidebar(page).getByRole("link", { name: "News 1 unread" }).click();
  await expect(page).toHaveURL(`/folders/${news.id}`);
  await expect(posts).toHaveCount(1);
  await expect(posts).toContainText("Field Notes post");
  await sidebar(page).getByRole("link", { name: "Design 1 unread" }).click();
  await expect(posts).toHaveCount(1);
  await expect(posts).toContainText("Weekly Digest post");

  // Out of its folder, to the top level.
  await sidebar(page).getByRole("link", { name: "Manage subscriptions" }).click();
  await move("Field Notes", "No folder");
  await expect
    .poll(() => outline(page))
    .toEqual(["# Design", "Weekly Digest", "# News", "# No folder", "Field Notes"]);
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "News", exact: true })).toBeVisible();

  // A failure is explained on the row, which stays where it was.
  await page.route("**/api/v1/subscriptions/*", (route) => route.abort(), { times: 1 });
  await move("Field Notes", "Design");
  await expect(main(page).getByRole("alert")).toContainText("Couldn't reach BlogRSS");

  await page.reload();
  expect(await outline(page)).toEqual([
    "# Design",
    "Weekly Digest",
    "# News",
    "# No folder",
    "Field Notes",
  ]);
});

/** Records whether any row is ever drawn away from its place, as a glide does. */
async function watchForGlides(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __glided: boolean; __watching?: boolean };
    w.__glided = false;
    if (w.__watching) return;
    w.__watching = true;
    const check = () => {
      for (const li of document.querySelectorAll("main ul[aria-label=Subscriptions] > li")) {
        if (!["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(li).transform))
          w.__glided = true;
      }
      requestAnimationFrame(check);
    };
    check();
  });
}
const glided = (page: Page) =>
  page.evaluate(() => (window as unknown as { __glided: boolean }).__glided);

test("a moved blog glides to its folder, but not from the keyboard or with reduced motion", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const design = await createFolder(page, "Design");
  await createFolder(page, "News");
  await follow(page, feeds, "Field Notes", design);
  await follow(page, feeds, "Weekly Digest", design);
  await page.goto("/subscriptions");

  await watchForGlides(page);
  await choose(page, "Field Notes", "Move to folder");
  await page.getByRole("menuitemradio", { name: "News" }).click();
  await expect
    .poll(() => outline(page))
    .toEqual(["# Design", "Weekly Digest", "# News", "Field Notes"]);
  await expect.poll(() => glided(page)).toBe(true);
  await page.waitForTimeout(600);

  await watchForGlides(page);
  await actions(page, "Field Notes").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.getByRole("menuitem", { name: "Move to folder" }).focus();
  await page.keyboard.press("Enter");
  // The folder it's in now has the focus, so the arrows start from there.
  await expect(page.getByRole("menuitemradio", { name: "News" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitemradio", { name: "Design" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect
    .poll(() => outline(page))
    .toEqual(["# Design", "Field Notes", "Weekly Digest", "# News"]);
  await expect(actions(page, "Field Notes")).toBeFocused();
  await page.waitForTimeout(400);
  expect(await glided(page)).toBe(false);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await watchForGlides(page);
  await choose(page, "Field Notes", "Move to folder");
  await page.getByRole("menuitemradio", { name: "News" }).click();
  await expect
    .poll(() => outline(page))
    .toEqual(["# Design", "Weekly Digest", "# News", "Field Notes"]);
  await page.waitForTimeout(400);
  expect(await glided(page)).toBe(false);
});

test("folders with long names and their menu, form and dialog are accessible and fit", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  test.setTimeout(90_000);
  await signUp(page);
  const long = "Everything-about-typography-and-the-long-history-of-letters-without-a-single-space";
  const folder = await createFolder(page, long);
  await createFolder(page, "مجلد الأخبار");
  await createFolder(page, "🍳");
  await follow(page, feeds, "Field Notes", folder);
  await follow(page, feeds, "Weekly Digest");

  // By tag: a dialog hides <main> from roles.
  const fits = () => page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth);
  const check = async () => {
    await page.waitForTimeout(300);
    await expectAccessible(page);
    // Left at the phone's width.
    expect(await fits()).toBe(true);
  };

  await page.goto("/subscriptions");
  await check();

  await choose(page, "Field Notes", "Move to folder");
  await check();
  const menu = await page.getByRole("menu").boundingBox();
  expect(menu && menu.x >= 0 && menu.x + menu.width <= 390).toBe(true);
  await page.keyboard.press("Escape");

  await choose(page, long, "Rename");
  const input = main(page).getByRole("textbox", { name: "Folder name" });
  await input.fill("🍳");
  await input.press("Enter");
  await expect(main(page).getByRole("alert")).toBeVisible();
  await check();
  await input.press("Escape");

  await choose(page, long, "Delete folder");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await check();
});

test("open folders stay open on this device, from the first HTML", async ({ page, feeds }) => {
  await signUp(page);
  const reading = await createFolder(page, "Reading");
  const tools = await createFolder(page, "Tools");
  await follow(page, feeds, "Field Notes", reading);
  await follow(page, feeds, "Weekly Digest", tools);
  const toggle = (name: string) => sidebar(page).getByRole("button", { name: `Feeds in ${name}` });

  await page.goto("/");
  await toggle("Reading").click();
  await expect(toggle("Reading")).toHaveAttribute("aria-expanded", "true");

  await page.reload();
  await expect(toggle("Reading")).toHaveAttribute("aria-expanded", "true");
  await expect(sidebar(page).getByRole("link", { name: /^Field Notes/ })).toBeVisible();
  await expect(toggle("Tools")).toHaveAttribute("aria-expanded", "false");
  // The server renders it open, so nothing moves once the page hydrates.
  const html = await (await page.request.get("/")).text();
  expect(html).toMatch(/aria-expanded="true"[^>]*aria-label="Feeds in Reading"/);
  expect(html).toMatch(/aria-expanded="false"[^>]*aria-label="Feeds in Tools"/);

  await toggle("Reading").click();
  await page.reload();
  await expect(toggle("Reading")).toHaveAttribute("aria-expanded", "false");
});
