import { mkdir, readdir, writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { devices, type Page } from "@playwright/test";
import type { Folder, PostPage, Subscription } from "@repo/api-types";
import { expect, type FeedItem, type Feeds, test } from "./fixtures";
import { WEB_ORIGIN } from "./ports";

// Every primary screen, as a reader with an ordinary library sees it: axe at
// both widths, in both schemes and every palette. Set E2E_SCREENS to a folder
// to keep the review set: a picture of each screen at both widths and in both
// schemes, with an index.html grid.

const SHOTS = process.env.E2E_SCREENS;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PALETTES = ["tide", "graphite", "paper", "moss", "dusk"];
const DESKTOP = [1440];
const PHONE = [390];
const BOTH = [1440, 390];

interface Screen {
  name: string;
  path: string;
  widths?: number[];
  /** Whatever the reader does to get there. */
  open?: (page: Page) => Promise<void>;
  /** Requests that fail: the API can't be reached for them. */
  unreachable?: string | RegExp;
}

/** The reader's desktop, or a touch phone signed in as the same reader. */
async function device(desktop: Page, width: number, { unreachable }: Screen) {
  const browser = desktop.context().browser();
  if (!browser) throw new Error("no browser");
  const phone = { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } };
  const { defaultBrowserType: _, userAgent: __, ...touch } = phone;
  const context = await browser.newContext({
    baseURL: WEB_ORIGIN,
    storageState: await desktop.context().storageState(),
    ...(width === 390 ? touch : { viewport: { width, height: 900 } }),
  });
  if (unreachable) await context.route(unreachable, (route) => route.abort());
  return { context, page: await context.newPage() };
}

/** Colours move when the scheme or palette changes: wait for what stays. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    const running = document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY);
    await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
  });

async function check(desktop: Page, screen: Screen) {
  const { name, path, widths = BOTH, open } = screen;
  const found: string[] = [];
  for (const width of widths) {
    const { context, page } = await device(desktop, width, screen);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);
    await open?.(page);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      const backgrounds = new Set<string>();
      for (const palette of PALETTES) {
        await page.evaluate((p) => {
          document.documentElement.dataset.palette = p;
        }, palette);
        await settle(page);
        backgrounds.add(
          await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor),
        );
        if (SHOTS && palette === "tide") {
          await page.screenshot({ path: `${SHOTS}/${name}-${width}-${colorScheme}.png` });
        }
        const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
        for (const v of violations) {
          const targets = v.nodes.map((n) => n.target.join(" ")).join(", ");
          found.push(`${name} ${width} ${colorScheme} ${palette}: ${v.id} ${v.help} at ${targets}`);
        }
      }
      expect(backgrounds.size, "each palette has its own background").toBe(PALETTES.length);
    }
    await context.close();
  }
  expect.soft(found, `axe on ${name}`).toEqual([]);
}

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Mary Delany", email: `mary-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();

const article = (feeds: Feeds) => `
<p>Most of what a tide table tells you was known before anyone could say why. <a href="https://example.com/tables">Harbour masters kept them by hand</a>, a line for each high water, and the pattern was plain within a month.</p>
<p>I started keeping my own last winter. It takes about a minute a day, and it has changed how I walk to work.</p>
<img src="${feeds.imageUrl("1200x800")}" width="1200" height="800" alt="The harbour at low water">
<h2>What to write down</h2>
<p>Keep it short, or you will stop. Three things are enough:</p>
<ul><li>the time of high water, to the nearest five minutes</li><li>how far up the steps it came</li><li>the wind, if there was any</li></ul>
<blockquote><p>The sea is punctual. It is the rest of us who are late.</p></blockquote>
<h2>Reading it back</h2>
<p>After a fortnight, put the numbers in a file and look for the fifty minutes the tide loses each day.</p>
<pre><code>awk '{ print $1, $2 - last; last = $2 }' tides.txt | sort | head -14</code></pre>
<table><thead><tr><th>Day</th><th>High water</th><th>Step</th></tr></thead><tbody><tr><td>Monday</td><td>06:40</td><td>9</td></tr><tr><td>Tuesday</td><td>07:25</td><td>10</td></tr><tr><td>Wednesday</td><td>08:15</td><td>11</td></tr></tbody></table>
<p>By the third week you will stop checking the file.</p>`;

/** Blogs in two folders, with read, unread and saved posts. */
async function library(page: Page, feeds: Feeds) {
  await signUp(page);
  const folder = async (name: string) =>
    (await (await page.request.post("/api/v1/folders", { data: { name } })).json()) as Folder;
  const follow = async (title: string, items: FeedItem[], folderId?: string) => {
    const name = await feeds.create("atom", title);
    for (const item of [...items].reverse()) await feeds.publish(name, item);
    const res = await page.request.post("/api/v1/subscriptions", {
      data: { url: feeds.url(name), ...(folderId && { folderId }) },
    });
    expect(res.status(), await res.text()).toBe(201);
    return { name, sub: (await res.json()) as Subscription };
  };
  const design = await folder("Design");
  const engineering = await folder("Engineering");
  const harbour = await follow("Harbour Notes", [
    {
      title: "Keeping a tide table by hand",
      author: "Ines Duarte",
      content: article(feeds),
      publishedAt: hoursAgo(2),
      enclosures: [
        { url: "https://example.com/tide-table.mp3", type: "audio/mpeg", length: 18_400_000 },
      ],
    },
    {
      title: "Why the old pier leans",
      author: "Ines Duarte",
      content: "<p>The north piles were driven into sand, and the south ones into clay.</p>",
      publishedAt: hoursAgo(75),
    },
  ]);
  await follow(
    "Plain Type",
    [
      {
        title: "A typeface is a set of compromises, and the good ones admit it",
        author: "Tomasz Lewandowski",
        content: `<p><img src="${feeds.imageUrl("type")}" width="80" height="80">Every letter wants a different width, and the grid gives them one.</p>`,
        publishedAt: hoursAgo(5),
      },
      {
        title: "Numbers that line up",
        content: "<p>Tabular figures belong in every column you expect someone to compare.</p>",
        publishedAt: hoursAgo(30),
      },
      { title: "The case for longer lines", publishedAt: hoursAgo(200) },
    ],
    design.id,
  );
  await follow(
    "Slow Systems",
    [
      {
        title: "We turned off the cache and nothing happened",
        author: "Grace Okafor",
        content: "<p>Three years of invalidation bugs, for eleven milliseconds…</p>",
        publishedAt: hoursAgo(9),
      },
      {
        title: "Postgres is the queue",
        author: "Grace Okafor",
        content: "<p>One table, one index and SKIP LOCKED took us further than the broker did.</p>",
        publishedAt: hoursAgo(52),
      },
      {
        title: "What an on-call rota is for",
        author: "Sam Whitfield",
        content: "<p>It isn't for fixing things at night.</p>",
        publishedAt: hoursAgo(120),
      },
    ],
    engineering.id,
  );
  await follow(
    "Small Dispatches",
    [
      {
        title: "",
        content: "<p>Found a 1962 railway timetable in a library book, used as a bookmark.</p>",
        publishedAt: hoursAgo(14),
      },
      { title: "Letters from the allotment", publishedAt: hoursAgo(98) },
    ],
    design.id,
  );
  const { items } = (await (await page.request.get("/api/v1/posts")).json()) as PostPage;
  const post = (title: string) => {
    const found = items.find((p) => p.title === title);
    if (!found) throw new Error(`no post titled ${title}`);
    return found.id;
  };
  for (const title of ["Postgres is the queue", "Why the old pier leans", "Numbers that line up"])
    await page.request.put(`/api/v1/posts/${post(title)}/read`);
  for (const title of ["Postgres is the queue", "Keeping a tide table by hand"])
    await page.request.put(`/api/v1/posts/${post(title)}/saved`);
  return { harbour, design, post };
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("signed-out screens", async ({ page }) => {
  test.setTimeout(180_000);
  await check(page, { name: "login", path: "/login" });
  await check(page, {
    name: "login-error",
    path: "/login",
    open: async (p) => {
      await p.getByLabel("Email").fill("mary@example.com");
      await p.getByLabel("Password").fill("not the password");
      await p.keyboard.press("Enter");
      await expect(p.getByRole("main").getByRole("alert").first()).toBeVisible();
    },
  });
  await check(page, { name: "register", path: "/register" });
});

test("a new reader's screens", async ({ page }) => {
  test.setTimeout(180_000);
  await signUp(page);
  await check(page, { name: "first-run", path: "/" });
  await check(page, { name: "subscriptions-empty", path: "/subscriptions" });
});

test("the river's screens", async ({ page, feeds }) => {
  test.setTimeout(300_000);
  const { harbour, design } = await library(page, feeds);
  await check(page, { name: "all", path: "/" });
  await check(page, { name: "unread", path: "/unread" });
  await check(page, { name: "saved", path: "/saved" });
  await check(page, { name: "feed", path: `/feeds/${harbour.sub.feed.id}` });
  await check(page, { name: "folder", path: `/folders/${design.id}` });
  await check(page, { name: "search", path: "/search" });
  await check(page, { name: "search-results", path: "/search?q=tide" });
  await check(page, { name: "search-nothing", path: "/search?q=lighthouse" });
});

test("the reading view's screens", async ({ page, feeds }) => {
  test.setTimeout(300_000);
  const { post } = await library(page, feeds);
  await check(page, { name: "post", path: `/posts/${post("Keeping a tide table by hand")}` });
  await check(page, {
    name: "post-end",
    path: `/posts/${post("Keeping a tide table by hand")}`,
    open: (p) =>
      p
        .locator("main")
        .first()
        .evaluate((el) => el.scrollTo(0, el.scrollHeight)),
  });
  await check(page, {
    name: "post-excerpt",
    path: `/posts/${post("We turned off the cache and nothing happened")}`,
  });
  await check(page, {
    name: "post-save-failed",
    unreachable: "**/api/v1/posts/*/saved",
    path: `/posts/${post("Why the old pier leans")}`,
    open: async (p) => {
      await p.getByRole("main").getByRole("button", { name: "Save" }).click();
      await expect(p.getByRole("main").getByRole("alert")).toBeVisible();
    },
  });
  await check(page, { name: "post-missing", path: "/posts/00000000-0000-0000-0000-000000000000" });
  await check(page, { name: "not-found", path: "/nothing-here" });
});

test("managing and settings screens", async ({ page, feeds }) => {
  test.setTimeout(300_000);
  await library(page, feeds);
  await check(page, { name: "subscriptions", path: "/subscriptions" });
  await check(page, {
    name: "subscriptions-menu",
    path: "/subscriptions",
    open: (p) => button(p, "Actions for Harbour Notes").click(),
  });
  await check(page, {
    name: "subscriptions-colour",
    path: "/subscriptions",
    open: (p) => button(p, "Colour of Harbour Notes").click(),
  });
  await check(page, {
    name: "unsubscribe",
    path: "/subscriptions",
    open: async (p) => {
      await button(p, "Actions for Harbour Notes").click();
      await p.getByRole("menuitem", { name: /Unsubscribe/ }).click();
      await expect(p.getByRole("alertdialog")).toBeVisible();
    },
  });
  await check(page, { name: "settings", path: "/settings" });
  await check(page, {
    name: "settings-end",
    path: "/settings",
    open: (p) => button(p, "Sign out").scrollIntoViewIfNeeded(),
  });
});

test("layers over the river", async ({ page, feeds }) => {
  test.setTimeout(300_000);
  const { harbour } = await library(page, feeds);
  await check(page, {
    name: "add-blog",
    path: "/",
    open: (p) => p.getByRole("banner").getByRole("button", { name: "Add blog" }).click(),
  });
  await check(page, {
    name: "palette",
    path: "/",
    open: async (p) => {
      await expect(p.locator("kbd", { hasText: /K$/ }).first()).toBeAttached();
      await p.keyboard.press("ControlOrMeta+k");
      await p.keyboard.type("no");
      await expect(p.getByRole("option").first()).toBeVisible();
    },
  });
  await check(page, {
    name: "drawer",
    path: "/",
    widths: PHONE,
    open: async (p) => {
      await button(p, "Open menu").click();
      await expect(p.getByRole("dialog", { name: "Menu" })).toBeVisible();
    },
  });
  await check(page, {
    name: "folders-open",
    path: "/",
    widths: DESKTOP,
    open: async (p) => {
      for (const t of await p.getByRole("button", { name: /^Feeds in/ }).all()) await t.click();
    },
  });
  let n = 0;
  await check(page, {
    name: "new-posts",
    path: "/",
    open: async (p) => {
      n += 1;
      await feeds.publish(harbour.name, {
        title: `The ferry is back, week ${n}`,
        publishedAt: new Date().toISOString(),
      });
      await expect(p.getByRole("button", { name: /new post/ })).toBeVisible({ timeout: 20_000 });
    },
  });
  await check(page, {
    name: "river-error",
    unreachable: /\/api\/v1\/posts\?/,
    path: "/",
    open: (p) => expect(p.getByRole("main").getByRole("alert")).toBeVisible({ timeout: 20_000 }),
  });
  await page.context().addCookies([
    {
      name: "blogrss_prefs",
      value: "tide.system.md.default.sans.on.rail",
      url: WEB_ORIGIN,
    },
  ]);
  await check(page, { name: "rail", path: "/", widths: DESKTOP });
});

test.afterAll(async () => {
  if (!SHOTS) return;
  await mkdir(SHOTS, { recursive: true });
  const files = (await readdir(SHOTS)).filter((f) => f.endsWith(".png"));
  const names = [...new Set(files.map((f) => f.replace(/-(1440|390)-(light|dark)\.png$/, "")))];
  const cell = (file: string) =>
    files.includes(file)
      ? `<a href="${file}"><img src="${file}" loading="lazy" alt="${file}"></a>`
      : "";
  const sections = names.map((name) => {
    const shots = [1440, 390].flatMap((w) =>
      ["light", "dark"].map((s) => cell(`${name}-${w}-${s}.png`)),
    );
    return `<h2>${name}</h2><div>${shots.join("")}</div>`;
  });
  await writeFile(
    `${SHOTS}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>BlogRSS screens</title>
<style>body{font:14px system-ui;margin:24px}div{display:flex;gap:12px;overflow-x:auto}img{height:360px;border:1px solid #8884}</style>
<h1>BlogRSS screens</h1>${sections.join("\n")}`,
  );
});
