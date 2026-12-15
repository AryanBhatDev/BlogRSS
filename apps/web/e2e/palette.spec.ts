import type { Page } from "@playwright/test";
import type { Folder, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Vannevar Bush", email: `van-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

async function follow(page: Page, feeds: Feeds, title: string, posts: string[] = []) {
  const name = await feeds.create("json", title);
  for (const post of posts) await feeds.publish(name, { title: post });
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Subscription;
}

async function addFolder(page: Page, name: string) {
  const res = await page.request.post("/api/v1/folders", { data: { name } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()) as Folder;
}

const palette = (page: Page) => page.getByRole("dialog", { name: "Command palette" });
const input = (page: Page) => palette(page).getByRole("combobox");
const options = (page: Page) => palette(page).getByRole("option");
const selected = (page: Page) => palette(page).getByRole("option", { selected: true });
const rows = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");

/** Waits for the app to be interactive, then presses the shortcut. */
async function open(page: Page, keys = "ControlOrMeta+k") {
  await expect(page.locator("kbd", { hasText: /K$/ })).toBeAttached();
  await page.keyboard.press(keys);
  await expect(palette(page)).toBeVisible();
}

/**
 * How many animations the palette and its backdrop are running. The page
 * behind may have its own: the river's skeleton pulses while posts load.
 */
async function paletteAnimations(page: Page) {
  const parts = page.locator(".kit-command, .kit-command-overlay");
  await expect(parts).toHaveCount(2);
  return parts.evaluateAll((els) =>
    els.reduce((n, el) => n + el.getAnimations({ subtree: true }).length, 0),
  );
}

test("the shortcut opens the palette at once, and Escape puts focus back", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  const saved = page
    .getByRole("navigation", { name: "Feeds" })
    .getByRole("link", { name: "Saved" });

  for (const keys of ["Meta+k", "Control+k"]) {
    await saved.focus();
    await open(page, keys);
    await expect(input(page)).toBeFocused();
    expect(await paletteAnimations(page)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(palette(page)).toHaveCount(0);
    await expect(saved).toBeFocused();
  }

  // From a text field too, and the same keys close it.
  const box = page.getByRole("searchbox").filter({ visible: true });
  await box.fill("half a thought");
  await open(page);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(palette(page)).toHaveCount(0);
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("half a thought");
});

test("typing finds views, folders and feeds, and the keyboard goes there", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", ["Tea in the field"]);
  await follow(page, feeds, "Weekly Digest");
  await follow(page, feeds, "Algo Weekly");
  const folder = await addFolder(page, "Fieldwork");
  await page.goto("/saved");

  // Before typing: everywhere there is to go.
  await open(page);
  await expect(palette(page).getByRole("group", { name: "Views" }).getByRole("option")).toHaveText([
    "All",
    "Unread",
    "Saved",
    "Subscriptions",
    "Settings",
  ]);
  await expect(
    palette(page).getByRole("group", { name: "Folders" }).getByRole("option"),
  ).toHaveText(["Fieldwork"]);
  await expect(palette(page).getByRole("group", { name: "Feeds" }).getByRole("option")).toHaveText([
    "Algo Weekly",
    "Field Notes",
    "Weekly Digest",
  ]);
  await expect(selected(page)).toHaveText("All");
  await expectAccessible(page);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Typing filters, and emphasises what matched.
  await input(page).fill("field");
  await expect(options(page)).toHaveText(["Fieldwork", "Field Notes", "Search for “field”"]);
  await expect(options(page).nth(1).locator("mark")).toHaveText("Field");
  await expect(selected(page)).toHaveText("Fieldwork");
  await expectAccessible(page);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Down and Up move the selection, which a screen reader follows, and wrap.
  await page.keyboard.press("ArrowDown");
  await expect(selected(page)).toHaveText("Field Notes");
  await expect(input(page)).toHaveAttribute(
    "aria-activedescendant",
    (await selected(page).getAttribute("id")) ?? "",
  );
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(selected(page)).toHaveText("Fieldwork");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/folders/${folder.id}`);
  await expect(palette(page)).toHaveCount(0);

  // It starts afresh each time. Initials work, and the best match is first.
  await open(page);
  await expect(input(page)).toHaveValue("");
  await page.keyboard.type("weekly");
  await expect(selected(page)).toHaveText("Weekly Digest");
  await input(page).fill("fn");
  await expect(selected(page)).toHaveText("Field Notes");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/feeds/${notes.feed.id}`);
  await expect(rows(page)).toHaveCount(1);

  // The mouse works too.
  await open(page);
  await options(page).filter({ hasText: "Unread" }).click();
  await expect(page).toHaveURL("/unread");
  await expect(palette(page)).toHaveCount(0);
});

test("it searches every post for what was typed", async ({ page, feeds }) => {
  await signUp(page);
  const notes = await follow(page, feeds, "Field Notes", ["Tea in the field", "Baking bread"]);
  await follow(page, feeds, "Loose Leaf", ["Loose tea"]);
  await page.goto(`/feeds/${notes.feed.id}`);

  // Nothing is called this, so searching is all that's left.
  await open(page);
  await page.keyboard.type(" tea ");
  await expect(options(page)).toHaveText(["Search for “tea”"]);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/search?q=tea");
  await expect(rows(page)).toHaveCount(2);

  // With matches in the way, it's one Up from the top.
  await open(page);
  await page.keyboard.type("l");
  await expect(selected(page)).toHaveText("Loose Leaf");
  await page.keyboard.press("ArrowUp");
  await expect(selected(page)).toHaveText("Search for “l”");
});

test("it stays out of the way of an open dialog", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await open(page);
  await page.keyboard.press("Escape");
  await page.getByRole("banner").getByRole("button", { name: "Add blog" }).click();
  await expect(page.getByRole("dialog", { name: "Add blog" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(palette(page)).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Add blog" })).toBeVisible();
});

test("many feeds and long names fit, and the selection scrolls into view", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const long = `Unbreakable${"x".repeat(200)}`;
  await follow(page, feeds, long);
  await follow(page, feeds, "مدونة التقنية 🦊");
  for (let i = 1; i <= 20; i++) await addFolder(page, `Folder ${i}`);
  await page.goto("/");
  await open(page);

  // Up from the top is the last one, which starts out of sight.
  const last = options(page).last();
  await expect(last).not.toBeInViewport();
  await page.keyboard.press("ArrowUp");
  await expect(last).toHaveAttribute("aria-selected", "true");
  await expect(last).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("ArrowDown");
  await expect(palette(page).getByText("Views", { exact: true })).toBeInViewport({ ratio: 1 });

  await input(page).fill("unbreakable");
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await palette(page).boundingBox();
  expect(box?.x).toBe(16);
  expect(box?.width).toBe(358);
  const option = await selected(page).boundingBox();
  expect((option?.x ?? 0) + (option?.width ?? 999)).toBeLessThanOrEqual(374);
  await expectAccessible(page);
});
