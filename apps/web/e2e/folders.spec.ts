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
