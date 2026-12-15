import type { Page } from "@playwright/test";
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

async function follow(page: Page, feeds: Feeds, name: string) {
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
}

const view = (page: Page) => page.getByRole("main");
const title = (page: Page, name: string) => view(page).getByRole("heading", { level: 1, name });
const announcer = (page: Page) => view(page).getByRole("status");
const loadFull = (page: Page) => view(page).getByRole("button", { name: "Load full article" });
const dec = (day: number) => `2026-12-0${day}T09:00:00Z`;

const FULL = `<article><h1>Pressing flowers</h1>${"<p>Lay each flower flat between two sheets of blotting paper, and leave the book closed for two weeks.</p>".repeat(8)}<p>Then frame it.</p></article>`;

test("load the full article, or learn why not, then go on with j and save with s", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const name = await feeds.create("rss", "Field Notes");
  await feeds.publish(name, {
    title: "An empty page",
    content: "<p>Nothing behind this…</p>",
    page: "<p></p>",
    publishedAt: dec(1),
  });
  await feeds.publish(name, {
    title: "A page that is gone",
    content: "<p>It moved away…</p>",
    url: `${FEEDS_ORIGIN}/gone/${name}`,
    publishedAt: dec(2),
  });
  await feeds.publish(name, {
    title: "Pressing flowers",
    content: "<p>It takes a heavy book…</p>",
    page: FULL,
    publishedAt: dec(3),
  });
  await follow(page, feeds, name);
  await page.goto("/");
  await view(page).getByRole("link", { name: "Pressing flowers" }).click();

  // Success: the article takes the excerpt's place, and stays after a reload.
  await expect(view(page).getByText("It takes a heavy book")).toBeVisible();
  await loadFull(page).click();
  await expect(view(page).getByText("Then frame it.")).toBeVisible();
  await expect(view(page).getByText("It takes a heavy book")).toHaveCount(0);
  await expect(loadFull(page)).toHaveCount(0);
  await expect(announcer(page)).toHaveText("Full article loaded");
  await page.reload();
  await expect(view(page).getByText("Then frame it.")).toBeVisible();

  // The page can't be fetched: the reason shows inline and the excerpt stays.
  await expect(
    view(page).getByRole("link", { name: "Next post: A page that is gone" }),
  ).toBeVisible();
  await page.keyboard.press("j");
  await expect(title(page, "A page that is gone")).toBeVisible();
  await loadFull(page).click();
  const alert = view(page).getByRole("alert");
  await expect(alert).toContainText("Couldn't load the full article");
  await expect(alert).toContainText("its page can't be reached");
  await expect(view(page).getByText("It moved away")).toBeVisible();
  await expect(loadFull(page)).toBeEnabled();
  await expectAccessible(page);

  // The page has no article: the API's own sentence.
  await page.keyboard.press("j");
  await expect(title(page, "An empty page")).toBeVisible();
  await expect(alert).toHaveCount(0);
  await loadFull(page).click();
  await expect(alert).toContainText("Couldn't find the article on that page");

  await page.keyboard.press("s");
  await expect(view(page).getByRole("button", { name: "Save" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(announcer(page)).toHaveText("Saved");
  await expectAccessible(page);
});

test("a post that came whole doesn't offer to load the article", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("atom", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers", content: FULL.repeat(3) });
  await follow(page, feeds, name);
  await page.goto("/");
  await view(page).getByRole("link", { name: "Pressing flowers" }).click();
  await expect(view(page).getByText("Then frame it.").first()).toBeVisible();
  await expect(loadFull(page)).toHaveCount(0);
});

test("attachments are listed with their type and size", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Recordings");
  await feeds.publish(name, {
    title: "Canal at dawn",
    enclosures: [
      {
        url: "https://cdn.example.com/canal%20at%20dawn.mp3",
        type: "audio/mpeg",
        length: 34216300,
      },
      {
        url: `https://cdn.example.com/${"unbroken-transcript-".repeat(8)}.pdf`,
        type: "application/pdf",
        length: 120_000,
      },
    ],
  });
  await follow(page, feeds, name);
  await page.goto("/");
  await view(page).getByRole("link", { name: "Canal at dawn" }).click();

  const items = view(page).getByRole("list", { name: "Attachments" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("MP3 audio · 34.2 MB");
  await expect(items.last()).toContainText("PDF · 120 KB");
  const link = items.first().getByRole("link", { name: "canal at dawn.mp3" });
  await expect(link).toHaveAttribute("href", "https://cdn.example.com/canal%20at%20dawn.mp3");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);

  await expectAccessible(page);
  // Still at 390 wide: a long file name doesn't widen the page.
  expect(await view(page).evaluate((m) => m.scrollWidth <= m.clientWidth)).toBe(true);
});

test("j and k move along the river, s and m change the post, and the keys are shown", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  for (const [i, t] of ["Oldest", "Middle", "Newest"].entries()) {
    await feeds.publish(name, {
      title: t,
      content: "<p>A line.</p>".repeat(60),
      publishedAt: dec(i + 1),
    });
  }
  await follow(page, feeds, name);
  await page.goto("/");
  await view(page).getByRole("link", { name: "Newest" }).click();
  await expect(title(page, "Newest")).toBeVisible();

  // The hints sit on the controls the keys press.
  const save = view(page).getByRole("button", { name: "Save" });
  await expect(save.locator("kbd")).toHaveText("S");
  await expect(save).toHaveAttribute("aria-keyshortcuts", "s");
  await expect(view(page).getByRole("button", { name: "Mark unread" }).locator("kbd")).toHaveText(
    "M",
  );
  const next = view(page).getByRole("link", { name: "Next post: Middle" });
  await expect(next.locator("kbd")).toHaveText("J");
  await expect(view(page).getByRole("link", { name: /^Previous post/ })).toHaveCount(0);

  // The next post opens at its top.
  await next.scrollIntoViewIfNeeded();
  await page.keyboard.press("j");
  await expect(title(page, "Middle")).toBeInViewport();
  await expect(announcer(page)).toHaveText("Marked as read");

  await page.keyboard.press("m");
  await expect(announcer(page)).toHaveText("Marked as unread");
  await expect(view(page).getByRole("button", { name: "Mark read" })).toBeVisible();
  await page.keyboard.press("m");
  await expect(announcer(page)).toHaveText("Marked as read");
  await page.keyboard.press("s");
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("s");
  await expect(announcer(page)).toHaveText("Removed from saved");

  // Browser shortcuts such as Ctrl+S and Ctrl+J are left alone.
  await page.keyboard.press("Control+s");
  await page.keyboard.press("Control+j");
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await expect(title(page, "Middle")).toBeVisible();

  await page.keyboard.press("j");
  await expect(title(page, "Oldest")).toBeVisible();
  await expect(view(page).getByRole("link", { name: "Previous post: Middle" })).toBeVisible();
  await page.keyboard.press("j");
  await expect(title(page, "Oldest")).toBeVisible();

  // It keeps its place after a reload.
  await page.reload();
  await expect(view(page).getByRole("link", { name: "Previous post: Middle" })).toBeVisible();
  await page.keyboard.press("k");
  await expect(title(page, "Middle")).toBeVisible();
});

test("j goes on past the posts the river had loaded", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  for (let i = 1; i <= 32; i++) {
    await feeds.publish(name, {
      title: `Note ${i}`,
      publishedAt: new Date(Date.UTC(2026, 9, i)).toISOString(),
    });
  }
  await follow(page, feeds, name);
  const second = await page.request.get("/api/v1/posts?limit=30");
  const { items } = (await second.json()) as { items: { id: string; title: string }[] };
  expect(items.at(-1)?.title).toBe("Note 3");
  // Opened by its address, so nothing but the river's first page is loaded.
  await page.goto(`/posts/${items.at(-1)?.id}`);
  await expect(view(page).getByRole("link", { name: "Next post: Note 2" })).toBeVisible();
  await page.keyboard.press("j");
  await expect(title(page, "Note 2")).toBeVisible();
});

test("a missing post says so inside the shell, with a way back", async ({
  page,
  expectAccessible,
}) => {
  await signUp(page);
  for (const id of ["00000000-0000-4000-8000-000000000000", "not-an-id"]) {
    await page.goto(`/posts/${id}`);
    await expect(title(page, "This post isn't available")).toBeVisible();
    await expect(page).toHaveTitle("Post not found · BlogRSS");
    await expect(page.getByRole("navigation", { name: "Feeds" })).toBeVisible();
  }
  await expectAccessible(page);
  await view(page).getByRole("link", { name: "Go to all posts" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a change made while the post is being refreshed keeps the post on screen", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers", content: "<p>Slowly.</p>" });
  await follow(page, feeds, name);
  const res = await page.request.get("/api/v1/posts");
  const { items } = (await res.json()) as { items: { id: string }[] };
  // The breadcrumb can ask for the post before the page brings it: hold that answer.
  await page.route(`**/api/v1/posts/${items[0]?.id}`, () => {});
  for (let i = 0; i < 5; i++) {
    await page.goto(`/posts/${items[0]?.id}`);
    // Pressed again if the page wasn't listening yet.
    await expect(async () => {
      await page.keyboard.press("s");
      await expect(announcer(page)).toHaveText(/aved/, { timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await expect(title(page, "Pressing flowers")).toBeVisible();
  }
});

test("posts opened from Unread stay in Unread, even as they're read", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  for (const [i, t] of ["Oldest", "Already read", "Middle", "Newest"].entries()) {
    await feeds.publish(name, { title: t, publishedAt: dec(i + 1) });
  }
  await follow(page, feeds, name);
  const res = await page.request.get("/api/v1/posts");
  const { items } = (await res.json()) as { items: { id: string; title: string }[] };
  const read = items.find((p) => p.title === "Already read");
  await page.request.put(`/api/v1/posts/${read?.id}/read`);

  await page.goto("/unread");
  await view(page).getByRole("link", { name: "Newest" }).click();
  await expect(view(page).getByRole("link", { name: "Next post: Middle" })).toBeVisible();
  await page.keyboard.press("j");
  await expect(title(page, "Middle")).toBeVisible();
  await expect(view(page).getByRole("link", { name: "Previous post: Newest" })).toBeVisible();
  // Reloaded, Unread no longer has this post: its time still gives the place.
  await expect(announcer(page)).toHaveText("Marked as read");
  await page.reload();
  await expect(view(page).getByRole("link", { name: "Next post: Oldest" })).toBeVisible();
});
