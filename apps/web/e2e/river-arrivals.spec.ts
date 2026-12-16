import type { Page } from "@playwright/test";
import type { PostPage, Subscription } from "@repo/api-types";
import { expect, type FeedItem, type Feeds, test } from "./fixtures";

// The live river (DESIGN-DIRECTIONS.md section 5): new posts are polled for,
// held behind a "N new posts" control, and inserted with the arrival motion
// only when the reader chooses it. The e2e API fetches feeds every second
// (FEED_REFRESH_INTERVAL) and the e2e build polls every second
// (NEXT_PUBLIC_RIVER_POLL_MS).

async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

/** Follows a new RSS feed holding `items` (first = oldest); returns its name and subscription. */
async function follow(page: Page, feeds: Feeds, title: string, items: FeedItem[]) {
  const name = await feeds.create("rss", title);
  for (const item of items) await feeds.publish(name, item);
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  return { name, sub: (await res.json()) as Subscription };
}

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const rows = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("listitem");
const titles = (page: Page) =>
  page.getByRole("main").getByRole("list", { name: "Posts" }).getByRole("link").allTextContents();
const announcer = (page: Page) =>
  page.getByRole("main").getByRole("status").filter({ hasText: "new post" });
const sidebarRow = (page: Page, title: string) =>
  page.getByRole("navigation", { name: "Feeds" }).getByRole("link", { name: title });

interface Recorded {
  row: string;
  pseudo: string | null;
  props: string[];
  transforms: string[];
  duration: number;
  easing: string;
  /** The easing from each keyframe to the next. */
  easings: string[];
}

/**
 * Records every Web Animation the page starts (what is animated, on which
 * row), and lets the test hide the tab.
 */
async function instrument(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __animations: unknown[]; __hidden: boolean };
    w.__animations = [];
    w.__hidden = false;
    Object.defineProperty(document, "visibilityState", {
      get: () => (w.__hidden ? "hidden" : "visible"),
    });
    Object.defineProperty(document, "hidden", { get: () => w.__hidden });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const animation = animate.call(this, keyframes, options);
      const timing = animation.effect?.getTiming();
      const frames = (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
      const props = new Set<string>();
      for (const f of frames)
        for (const k of Object.keys(f))
          if (!["offset", "computedOffset", "easing", "composite"].includes(k)) props.add(k);
      w.__animations.push({
        row: (this as HTMLElement).closest("li")?.textContent ?? "",
        pseudo: typeof options === "object" ? (options.pseudoElement ?? null) : null,
        props: [...props],
        transforms: frames.map((f) => String(f.transform ?? "")).filter(Boolean),
        duration: Number(timing?.duration ?? 0),
        easing: String(timing?.easing ?? ""),
        easings: frames.map((f) => f.easing),
      });
      return animation;
    };
  });
}

const recorded = (page: Page) =>
  page.evaluate(() => (window as unknown as { __animations: Recorded[] }).__animations);

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => {
    (window as unknown as { __hidden: boolean }).__hidden = h;
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

/** A river of two posts, then a third published while it's open. */
async function newPostWhileOpen(page: Page, feeds: Feeds) {
  await signUp(page);
  const { name } = await follow(page, feeds, "Field Notes", [
    { title: "Pressing flowers", publishedAt: minutesAgo(30) },
    { title: "Drying seeds", publishedAt: minutesAgo(20) },
  ]);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(2);
  await expect(sidebarRow(page, "Field Notes 2 unread")).toBeVisible();

  await feeds.publish(name, { title: "Fresh off the press" });
  const pill = page.getByRole("button", { name: "1 new post" });
  await expect(pill).toBeVisible({ timeout: 15_000 });
  // Found but held: the list hasn't moved.
  expect(await titles(page)).toEqual(["Drying seeds", "Pressing flowers"]);
  return pill;
}

test("a post published while the river is open waits behind the pill, then arrives with motion", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await instrument(page);
  const pill = await newPostWhileOpen(page, feeds);
  await expect(announcer(page)).toHaveText("1 new post");
  await expectAccessible(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.evaluate(() => {
    (window as unknown as { __animations: unknown[] }).__animations = [];
  });
  await pill.click();

  await expect(rows(page)).toHaveCount(3);
  expect(await titles(page)).toEqual(["Fresh off the press", "Drying seeds", "Pressing flowers"]);
  await expect(pill).toHaveCount(0);
  await expect(announcer(page)).toHaveText("1 new post added");
  await expect(sidebarRow(page, "Field Notes 3 unread")).toBeVisible();

  const animations = await recorded(page);
  // Composite-only: nothing but opacity and transform moves.
  for (const a of animations)
    expect(["opacity", "transform"]).toEqual(expect.arrayContaining(a.props));
  const arriving = animations.filter((a) => a.row.includes("Fresh off the press"));
  // The row rises 8px and fades in over 220ms, ease-out.
  expect(arriving).toContainEqual(
    expect.objectContaining({
      pseudo: null,
      props: expect.arrayContaining(["opacity", "transform"]),
      transforms: expect.arrayContaining([expect.stringContaining("-8px")]),
      duration: 220,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
    }),
  );
  // The feed-colour bar holds, then fades with ease: opacity only.
  const bar = arriving.find((a) => a.pseudo === "::before");
  expect(bar).toMatchObject({ props: ["opacity"], duration: 1600 });
  expect(bar?.easings[1]).toBe("ease");
  // The rows below move down with the layout spring.
  const below = animations.filter((a) => a.row.includes("Drying seeds"));
  expect(below).toContainEqual(expect.objectContaining({ props: ["transform"] }));
});

test("mark all as read leaves the posts held behind the pill unread", async ({ page, feeds }) => {
  await newPostWhileOpen(page, feeds);

  await page.getByRole("button", { name: "Mark all as read" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Marked" })).toHaveText(
    "Marked 2 posts as read",
  );
  await expect(sidebarRow(page, "Field Notes 1 unread")).toBeVisible();
  const unread = (await (await page.request.get("/api/v1/posts?unread=true")).json()) as PostPage;
  expect(unread.items.map((p) => p.title)).toEqual(["Fresh off the press"]);
});

test("the rows below slide for a few new posts, and not across many", async ({ page, feeds }) => {
  await page.setViewportSize({ width: 1440, height: 880 });
  await instrument(page);
  await signUp(page);
  const old = Array.from({ length: 20 }, (_, i) => ({
    title: `Old ${i + 1}.`,
    publishedAt: minutesAgo(300 - i),
  }));
  const { name } = await follow(page, feeds, "Field Notes", old);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(20);

  /** Publishes and shows `count` posts; returns the rows already there that slid, and those still in view. */
  const arrive = async (count: number, total: number) => {
    await setHidden(page, true);
    for (let i = 0; i < count; i++) await feeds.publish(name, { title: `New ${total}-${i}` });
    await expect
      .poll(
        async () => {
          const res = await page.request.get("/api/v1/posts?limit=100");
          return ((await res.json()) as PostPage).items.length;
        },
        { timeout: 15_000 },
      )
      .toBe(total);
    await page.evaluate(() => {
      (window as unknown as { __animations: unknown[] }).__animations = [];
    });
    await setHidden(page, false);
    await page.getByRole("button", { name: /new posts$/ }).click({ timeout: 15_000 });
    await expect(rows(page).first()).toContainText(`New ${total}-`);
    const inView = await rows(page).evaluateAll(async (all, arrived) => {
      // Motion may cancel an animation as it ends.
      const ended = (a: Animation) => a.finished.catch(() => undefined);
      await Promise.all(all.flatMap((li) => li.getAnimations().map(ended)));
      const bottom = document.querySelector("main")?.getBoundingClientRect().bottom ?? 0;
      return all
        .filter((li) => !li.textContent?.includes(arrived))
        .filter((li) => li.getBoundingClientRect().top < bottom)
        .map((li) => li.textContent);
    }, `New ${total}-`);
    const slid = (await recorded(page)).filter(
      (a) => !a.pseudo && a.row && !a.row.includes(`New ${total}-`),
    );
    return { slid: slid.map((a) => a.row), inView };
  };

  // All 13 rows in view move as one, those on their way out too: no gap.
  const few = await arrive(3, 23);
  expect(few.slid).toHaveLength(13);
  expect(few.inView).toHaveLength(10);
  // More than half the panel: what's left of the old rows is just there.
  const many = await arrive(9, 32);
  expect(many.slid).toEqual([]);
  expect(many.inView).toHaveLength(4);
  // 30 would fill a page and start the river again, with no old rows in it.
  expect(await arrive(29, 61)).toEqual({ slid: [], inView: [] });
});

test("under reduced motion new posts only fade in", async ({ page, feeds }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await instrument(page);
  const pill = await newPostWhileOpen(page, feeds);

  await page.evaluate(() => {
    (window as unknown as { __animations: unknown[] }).__animations = [];
  });
  await pill.click();
  await expect(rows(page)).toHaveCount(3);
  expect(await titles(page)).toEqual(["Fresh off the press", "Drying seeds", "Pressing flowers"]);

  const animations = await recorded(page);
  expect(animations.length).toBeGreaterThan(0);
  for (const a of animations) expect(a.props).toEqual(["opacity"]);
  expect(animations).toContainEqual(
    expect.objectContaining({
      row: expect.stringContaining("Fresh off the press"),
      pseudo: null,
      duration: 220,
    }),
  );
  expect(animations.filter((a) => a.row.includes("Drying seeds"))).toEqual([]);
});

test("polling stops while the tab is hidden and resumes when it's visible", async ({
  page,
  feeds,
}) => {
  await instrument(page);
  await signUp(page);
  const { name } = await follow(page, feeds, "Field Notes", [
    { title: "Pressing flowers", publishedAt: minutesAgo(30) },
  ]);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(1);

  let polls = 0;
  page.on("request", (req) => {
    if (new URL(req.url()).pathname === "/api/v1/posts") polls += 1;
  });
  await expect.poll(() => polls, { timeout: 5_000 }).toBeGreaterThan(0);

  await setHidden(page, true);
  await page.waitForTimeout(500); // a poll already in flight may land
  polls = 0;
  await feeds.publish(name, { title: "Fresh off the press" });
  await page.waitForTimeout(4_000);
  expect(polls).toBe(0);
  await expect(page.getByRole("button", { name: /new post/ })).toHaveCount(0);

  await setHidden(page, false);
  await expect(page.getByRole("button", { name: "1 new post" })).toBeVisible({ timeout: 10_000 });
  expect(polls).toBeGreaterThan(0);
  expect(await titles(page)).toEqual(["Pressing flowers"]);
});

test("a late find slots in by date, and a flood shows the newest first", async ({
  page,
  feeds,
}) => {
  await instrument(page);
  await signUp(page);
  const { name } = await follow(page, feeds, "Field Notes", [
    { title: "Pressing flowers", publishedAt: minutesAgo(300) },
    { title: "Drying seeds", publishedAt: minutesAgo(200) },
  ]);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(2);

  // Published before a post already listed, but only found now.
  await feeds.publish(name, { title: "Found late", publishedAt: minutesAgo(250) });
  await page.getByRole("button", { name: "1 new post" }).click({ timeout: 15_000 });
  await expect(rows(page)).toHaveCount(3);
  expect(await titles(page)).toEqual(["Drying seeds", "Found late", "Pressing flowers"]);
  await expect(page.getByRole("list", { name: "Posts" })).toBeFocused();

  // More new posts than one page: none goes missing in between.
  // The tab is hidden until the API has them all, so one poll finds them.
  await setHidden(page, true);
  const flood = Array.from({ length: 35 }, (_, i) => `Flood ${i + 1}`);
  for (const [i, title] of flood.entries())
    await feeds.publish(name, { title, publishedAt: minutesAgo(100 - i) });
  await expect
    .poll(
      async () => {
        const res = await page.request.get("/api/v1/posts?limit=100");
        return ((await res.json()) as PostPage).items.length;
      },
      { timeout: 15_000 },
    )
    .toBe(38);
  await setHidden(page, false);
  await page.getByRole("button", { name: "30+ new posts" }).click({ timeout: 15_000 });
  await expect(rows(page).first()).toContainText("Flood 35");
  await expect(async () => {
    await page.getByRole("main").evaluate((main) => main.scrollTo(0, main.scrollHeight));
    await expect(rows(page)).toHaveCount(38, { timeout: 1000 });
  }).toPass();
  expect(await titles(page)).toEqual([
    ...flood.reverse(),
    "Drying seeds",
    "Found late",
    "Pressing flowers",
  ]);
});

test("Saved and Unread follow what the reader did, without calling it new posts", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  await follow(page, feeds, "Field Notes", [
    { title: "Pressing flowers", publishedAt: minutesAgo(30) },
    { title: "Drying seeds", publishedAt: minutesAgo(20) },
  ]);
  const nav = page.getByRole("navigation", { name: "Feeds" });
  const pill = page.getByRole("button", { name: /new posts?$/ });

  // Visit both views, so they're cached before anything changes.
  await page.goto("/saved");
  await expect(page.getByRole("main").getByText(/./).first()).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await nav.getByRole("link", { name: /^Unread/ }).click();
  await expect(rows(page)).toHaveCount(2);

  // Opening a post reads it; then save it.
  await page.getByRole("link", { name: "Drying seeds" }).click();
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(nav.getByRole("link", { name: "Unread 1 unread" })).toBeVisible();

  await nav.getByRole("link", { name: /^Unread/ }).click();
  await expect.poll(() => titles(page)).toEqual(["Pressing flowers"]);
  await nav.getByRole("link", { name: "Saved" }).click();
  await expect.poll(() => titles(page)).toEqual(["Drying seeds"]);
  await expect(pill).toHaveCount(0);
});
