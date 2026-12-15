import type { Browser, Locator, Page } from "@playwright/test";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `hedy-${id}@example.com`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Hedy Lamarr", email, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
  return { name: "Hedy Lamarr", email };
}

/** Follows a feed with one post and returns the post's path. */
async function followOnePost(page: Page, feeds: Feeds) {
  const name = await feeds.create("rss", "Field Notes");
  await feeds.publish(name, {
    title: "Pressing flowers",
    content: `<p>${"Pressing a flower takes a heavy book and some time. ".repeat(12)}</p>`,
  });
  const sub = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(sub.status(), await sub.text()).toBe(201);
  const posts = await (await page.request.get("/api/v1/posts")).json();
  return `/posts/${posts.items[0].id}`;
}

/** The --bg-0 of each palette, from DESIGN-DIRECTIONS.md 3.4.1. */
const PALETTES = {
  Tide: { light: "rgb(236, 245, 250)", dark: "rgb(8, 16, 19)" },
  Graphite: { light: "rgb(242, 243, 246)", dark: "rgb(13, 14, 16)" },
  Paper: { light: "rgb(248, 242, 235)", dark: "rgb(18, 13, 8)" },
  Moss: { light: "rgb(238, 246, 239)", dark: "rgb(10, 16, 11)" },
  Dusk: { light: "rgb(245, 242, 252)", dark: "rgb(15, 13, 21)" },
};

const expectBackground = (page: Page, colour: string) =>
  expect(page.locator("html")).toHaveCSS("background-color", colour);

const option = (page: Page, group: string, name: string) =>
  page.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });

/** Clicks what the reader sees: the option's label (the radio itself is visually hidden). */
async function choose(page: Page, group: string, name: string) {
  await option(page, group, name).locator("xpath=ancestor::label").click();
  await expect(option(page, group, name)).toBeChecked();
}

/** The page as first painted: with scripts off, only the server's HTML and CSS can set colours. */
async function withoutScripts(browser: Browser, page: Page, colorScheme: "light" | "dark") {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    colorScheme,
    storageState: await page.context().storageState(),
  });
  return context.newPage();
}

const preview = (page: Page) =>
  page.getByRole("figure", { name: "Preview" }).getByRole("paragraph");

const typeOf = (text: Locator) =>
  text.evaluate((el) => {
    const s = getComputedStyle(el);
    return { font: s.fontFamily, size: s.fontSize, leading: s.lineHeight };
  });

test("every palette applies across the app in both schemes, and axe is clean", async ({
  page,
  expectAccessible,
}) => {
  test.slow();
  await signUp(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await expect(option(page, "Palette", "Tide")).toBeChecked();

  for (const [name, colours] of Object.entries(PALETTES)) {
    await choose(page, "Palette", name);
    await page.emulateMedia({ colorScheme: "light" });
    await expectBackground(page, colours.light);
    await page.emulateMedia({ colorScheme: "dark" });
    await expectBackground(page, colours.dark);
    await expectAccessible(page);
  }

  // Dusk stays on every other page, signed in or not.
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("navigation", { name: "Feeds" }).getByRole("link", { name: "All" }).click();
  await expect(page).toHaveURL("/");
  await expectBackground(page, PALETTES.Dusk.light);
  await page.goBack();
  await expect(option(page, "Palette", "Dusk")).toBeChecked();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await expectBackground(page, PALETTES.Dusk.light);
});

test("System follows the device live; Light and Dark override it", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings");
  await expect(option(page, "Mode", "System")).toBeChecked();
  await expectBackground(page, PALETTES.Tide.dark);
  await page.emulateMedia({ colorScheme: "light" });
  await expectBackground(page, PALETTES.Tide.light);

  await choose(page, "Mode", "Dark");
  await expectBackground(page, PALETTES.Tide.dark);
  await page.emulateMedia({ colorScheme: "dark" });
  await choose(page, "Mode", "Light");
  await expectBackground(page, PALETTES.Tide.light);

  await choose(page, "Mode", "System");
  await expectBackground(page, PALETTES.Tide.dark);
});

test("switching palette or mode doesn't animate, whoever switches it", async ({ page }) => {
  await signUp(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await option(page, "Mode", "System").focus();
  // A transition that plays ends; one that is called off never does.
  await page.evaluate(() => {
    const w = window as { __played?: string[] };
    w.__played = [];
    document.addEventListener("transitionend", (e) => w.__played?.push(e.propertyName));
  });
  const played = async () => {
    await page.waitForTimeout(400);
    return page.evaluate(() => (window as { __played?: string[] }).__played);
  };

  await page.emulateMedia({ colorScheme: "dark" });
  await expectBackground(page, PALETTES.Tide.dark);
  expect(await played()).toEqual([]);

  await page.keyboard.press("ArrowRight");
  await expect(option(page, "Mode", "Light")).toBeChecked();
  await expectBackground(page, PALETTES.Tide.light);
  expect(await played()).toEqual([]);
});

test("the saved palette, mode and article type are in the first paint", async ({
  page,
  browser,
  feeds,
}) => {
  await signUp(page);
  const post = await followOnePost(page, feeds);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await choose(page, "Palette", "Moss");
  await choose(page, "Mode", "Dark");
  await choose(page, "Text size", "Large");
  await choose(page, "Line width", "Narrow");
  await choose(page, "Article font", "Serif");

  // The server sends the cookie back, or Safari would drop it after 7 days.
  const reloaded = await page.reload();
  expect((await reloaded?.allHeaders())?.["set-cookie"]).toMatch(
    /blogrss_prefs=moss\.dark\.lg\.narrow\.serif\.on\.full;.*Max-Age=34560000/i,
  );
  await expectBackground(page, PALETTES.Moss.dark);
  for (const [group, name] of [
    ["Palette", "Moss"],
    ["Mode", "Dark"],
    ["Text size", "Large"],
    ["Line width", "Narrow"],
    ["Article font", "Serif"],
  ] as const) {
    await expect(option(page, group, name)).toBeChecked();
  }

  const still = await withoutScripts(browser, page, "light");
  await still.goto("/settings");
  await expectBackground(still, PALETTES.Moss.dark);
  await expect(option(still, "Palette", "Moss")).toBeChecked();
  expect(await typeOf(preview(still))).toMatchObject({
    font: expect.stringMatching(/^"?Source Serif 4/),
    size: "20px",
  });
  await still.goto(post);
  await expectBackground(still, PALETTES.Moss.dark);
  expect(await typeOf(still.locator("[data-article-body] p").first())).toMatchObject({
    font: expect.stringMatching(/^"?Source Serif 4/),
    size: "20px",
  });
  await still.context().close();

  // A saved System still follows the device from the first paint.
  await choose(page, "Mode", "System");
  const followsDevice = await withoutScripts(browser, page, "light");
  await followsDevice.goto("/settings");
  await expectBackground(followsDevice, PALETTES.Moss.light);
  await followsDevice.context().close();
});

test("reading preferences change the article and nothing else", async ({ page, feeds }) => {
  await signUp(page);
  const post = await followOnePost(page, feeds);
  const body = page.locator("[data-article-body] p").first();
  const title = page.getByRole("heading", { level: 1, name: "Pressing flowers" });
  const chrome = page.getByRole("navigation", { name: "Feeds" }).getByRole("link").first();
  const widthOf = async (el: Locator) => (await el.boundingBox())?.width ?? 0;

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(post);
  const before = {
    body: await typeOf(body),
    title: await typeOf(title),
    chrome: await typeOf(chrome),
    width: await widthOf(body),
  };
  expect(before.body).toMatchObject({ size: "18px", leading: "30px" });

  await page.goto("/settings");
  const heading = await typeOf(page.getByRole("heading", { level: 1, name: "Settings" }));
  expect(await typeOf(preview(page))).toEqual(before.body);
  const previewWidth = await widthOf(preview(page));
  await choose(page, "Line width", "Wide");
  expect(await widthOf(preview(page))).toBeGreaterThan(previewWidth);
  await choose(page, "Text size", "Small");
  await choose(page, "Article font", "Serif");
  const after = await typeOf(preview(page));
  expect(after).toMatchObject({ size: "16px", leading: "28px" });
  expect(after.font).toMatch(/^"?Source Serif 4/);
  expect(await typeOf(page.getByRole("heading", { level: 1, name: "Settings" }))).toEqual(heading);

  await page.goto(post);
  expect(await typeOf(body)).toEqual(after);
  expect(await typeOf(title)).toEqual(before.title);
  expect(await typeOf(chrome)).toEqual(before.chrome);
});

test("the account section shows who is signed in and signs out", async ({ page }) => {
  const reader = await signUp(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL("/settings");
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }).getByText("Settings"),
  ).toHaveAttribute("aria-current", "page");

  const account = page.getByRole("region", { name: "Account" });
  await expect(account.getByText(reader.name)).toBeVisible();
  await expect(account.getByText(reader.email)).toBeVisible();
  await account.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
});

test("turning keyboard shortcuts off stops the letter keys and hides their hints", async ({
  page,
  browser,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const post = await followOnePost(page, feeds);
  const save = (p: Page) => p.getByRole("main").getByRole("button", { name: "Save" });
  const hint = (p: Page) => save(p).locator("kbd");
  // Open once, so the post is already read when S and M are pressed below.
  await page.goto(post);
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();
  await expect(hint(page)).toBeVisible();

  await page.goto("/settings");
  await expect(option(page, "Keyboard shortcuts", "On")).toBeChecked();
  await choose(page, "Keyboard shortcuts", "Off");
  await page.reload();
  await expect(option(page, "Keyboard shortcuts", "Off")).toBeChecked();

  // The hints are gone from the first paint, not taken away after it.
  const still = await withoutScripts(browser, page, "light");
  await still.goto(post);
  await expect(save(still)).toBeVisible();
  await expect(hint(still)).toBeHidden();
  await still.context().close();

  await page.goto(post);
  await expect(hint(page)).toBeHidden();
  await expect(save(page)).not.toHaveAttribute("aria-keyshortcuts");
  await page.keyboard.press("s");
  await page.keyboard.press("m");
  // The button still works, and the keys before it changed nothing.
  await save(page).click();
  await expect(save(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();

  await page.goto("/settings");
  await choose(page, "Keyboard shortcuts", "On");
  await expectAccessible(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(post);
  await expect(hint(page)).toBeVisible();
  await page.keyboard.press("s");
  await expect(save(page)).toHaveAttribute("aria-pressed", "false");
});
