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
