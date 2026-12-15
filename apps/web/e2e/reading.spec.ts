import type { Page } from "@playwright/test";
import type { PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";

/** A new reader, signed in through the API (the page shares its cookies). */
async function signUp(page: Page) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
}

const LONG_LINE = `const river = ${"posts.filter(Boolean).map(String) + ".repeat(8)}"";`;

/** An article with every element the reading view must fit to the panel. */
function richContent(feeds: Feeds) {
  const cells = (tag: string, n: number) =>
    Array.from(
      { length: 12 },
      (_, i) => `<${tag}>${tag === "th" ? "Column" : "Value"} ${n}.${i + 1}</${tag}>`,
    ).join("");
  return `
    <p>Pressing a flower takes <a href="https://example.com/presses">a heavy book</a> and time.</p>
    <img src="${feeds.imageUrl("poppy")}" width="1600" height="1600" alt="A pressed poppy">
    <h2>What you need</h2>
    <ul><li>Blotting paper</li><li>A heavy book</li></ul>
    <ol><li>Pick the flowers dry</li><li>Wait two weeks</li></ol>
    <blockquote><p>Patience is a flower that grows not in every garden.</p></blockquote>
    <p>Run <code>press --days 14</code> to begin.</p>
    <pre><code>${LONG_LINE}</code></pre>
    <table><thead><tr>${cells("th", 0)}</tr></thead><tbody><tr>${cells("td", 1)}</tr></tbody></table>
  `;
}

const sidebar = (page: Page) => page.getByRole("navigation", { name: "Feeds" });
const announcer = (page: Page) => page.getByRole("main").getByRole("status");

test("opening a post shows it, marks it read, and saves, unsaves and marks it unread", async ({
  page,
  feeds,
  expectAccessible,
}) => {
  await signUp(page);
  const name = await feeds.create("atom", "Field Notes");
  await feeds.publish(name, { title: "An older note", publishedAt: "2026-11-30T09:00:00Z" });
  await feeds.publish(name, {
    title: "Pressing flowers",
    author: "Mary Delany",
    content: richContent(feeds),
    url: "https://example.com/pressing-flowers",
    publishedAt: "2026-12-01T10:30:00Z",
  });
  const res = await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  expect(res.status(), await res.text()).toBe(201);
  const sub = (await res.json()) as Subscription;

  await page.goto("/");
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 2 unread" })).toBeVisible();

  // Open: the reading view shows the post and marks it read.
  await page.getByRole("main").getByRole("link", { name: "Pressing flowers" }).click();
  await expect(page).toHaveURL(/\/posts\/[0-9a-f-]+$/);
  const postId = page.url().split("/").pop();
  const view = page.getByRole("main");
  await expect(view.getByRole("heading", { level: 1, name: "Pressing flowers" })).toBeVisible();
  await expect(view.getByText("Field Notes", { exact: true })).toBeVisible();
  await expect(view.getByText("Mary Delany")).toBeVisible();
  await expect(view.locator("time")).toHaveAttribute("datetime", "2026-12-01T10:30:00Z");
  await expect(view.getByRole("heading", { level: 2, name: "What you need" })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 1 unread" })).toBeVisible();
  await expect(announcer(page)).toHaveText("Marked as read");
  await expect(view.getByRole("button", { name: "Mark unread" })).toBeVisible();

  // Links in the article and to the original open in a new tab, safely.
  const inArticle = view.getByRole("link", { name: "a heavy book" });
  await expect(inArticle).toHaveAttribute("target", "_blank");
  await expect(inArticle).toHaveAttribute("rel", /noopener/);
  const original = view.getByRole("link", { name: "Open original" });
  await expect(original).toHaveAttribute("href", "https://example.com/pressing-flowers");
  await expect(original).toHaveAttribute("target", "_blank");
  await expect(original).toHaveAttribute("rel", /noopener/);

  // Save, survive a reload, unsave.
  const save = view.getByRole("button", { name: "Save" });
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(announcer(page)).toHaveText("Saved");
  await expect
    .poll(async () => (await (await page.request.get(`/api/v1/posts/${postId}`)).json()).savedAt)
    .not.toBeNull();
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await expect(announcer(page)).toHaveText("Removed from saved");
  await expect
    .poll(async () => (await (await page.request.get(`/api/v1/posts/${postId}`)).json()).savedAt)
    .toBeNull();
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "false");

  // Mark unread restores the count, and the river shows it unread.
  await view.getByRole("button", { name: "Mark unread" }).click();
  await expect(announcer(page)).toHaveText("Marked as unread");
  await expect(view.getByRole("button", { name: "Mark read" })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "Field Notes 2 unread" })).toBeVisible();
  await expect
    .poll(async () => (await (await page.request.get(`/api/v1/posts/${postId}`)).json()).readAt)
    .toBeNull();
  await expect
    .poll(async () => {
      const subs = (await (
        await page.request.get("/api/v1/subscriptions")
      ).json()) as Subscription[];
      return subs.find((s) => s.id === sub.id)?.unreadCount;
    })
    .toBe(2);

  await expectAccessible(page);
});

test("a change to a post opened again keeps what changed in another tab", async ({
  page,
  feeds,
}) => {
  await page.clock.install();
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers", content: "<p>Slowly.</p>" });
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  await page.goto("/");
  const view = page.getByRole("main");
  await view.getByRole("link", { name: "Pressing flowers" }).click();
  const save = view.getByRole("button", { name: "Save" });
  await expect(save).toHaveAttribute("aria-pressed", "false");
  const postId = page.url().split("/").pop();

  // Back in the river for over a minute, while another tab saves the post.
  await sidebar(page).getByRole("link", { name: /^All/ }).click();
  await expect(page).toHaveURL("/");
  expect((await page.request.put(`/api/v1/posts/${postId}/saved`)).ok()).toBe(true);
  await page.clock.fastForward(61_000);

  // Opened again, the copy from before is old, so the page also asks for a
  // new one. A change made before that answer must not bring the old one back.
  await page.route(`**/api/v1/posts/${postId}`, () => {});
  await view.getByRole("link", { name: "Pressing flowers" }).click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: "Mark unread" }).click();
  await expect(view.getByRole("button", { name: "Mark read" })).toBeVisible();
  await expect(save).toHaveAttribute("aria-pressed", "true");
});

test("the article fits the panel at 1440 and 390: images shrink, code and tables scroll in their own box", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers", content: richContent(feeds) });
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Pressing flowers" }).click();
  const article = page.getByRole("main").getByRole("article");
  await expect(article.getByRole("img", { name: "A pressed poppy" })).toBeVisible();

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const fit = await page.getByRole("main").evaluate((main) => {
      const body = main.querySelector("[data-article-body]") as HTMLElement;
      const box = body.getBoundingClientRect();
      const within = (el: Element | null) => {
        const r = (el as HTMLElement).getBoundingClientRect();
        return r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
      };
      const scrolls = (sel: string) => {
        const el = body.querySelector(sel) as HTMLElement;
        return el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === "auto";
      };
      return {
        mainOverflows: main.scrollWidth > main.clientWidth,
        bodyWithinMain: box.right <= main.getBoundingClientRect().right,
        image: within(body.querySelector("img")),
        imageSquare:
          Math.abs(
            (body.querySelector("img") as HTMLElement).getBoundingClientRect().width -
              (body.querySelector("img") as HTMLElement).getBoundingClientRect().height,
          ) < 1,
        pre: within(body.querySelector("pre")) && scrolls("pre"),
        table: within(body.querySelector("table")) && scrolls("table"),
      };
    });
    expect(fit, `${width}px`).toEqual({
      mainOverflows: false,
      bodyWithinMain: true,
      image: true,
      imageSquare: true,
      pre: true,
      table: true,
    });
  }
});

test("a save the API turns down is put back and explained", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers", content: "<p>Slowly.</p>" });
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Pressing flowers" }).click();

  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/posts/*/saved", async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { error: "Something went wrong on our side" } });
  });
  const main = page.getByRole("main");
  const save = main.getByRole("button", { name: "Save" });
  const article = page.locator("[data-article-body]");
  const top = async () => (await article.boundingBox())?.y;
  const before = await top();
  await save.click();
  // Saved at once, before the API has answered.
  await expect(save).toHaveAttribute("aria-pressed", "true");
  answer();
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await expect(main.getByRole("alert")).toContainText("Couldn't save the post");
  await expect(announcer(page)).toBeEmpty();
  // The article stays where the reader's eyes are.
  expect(await top()).toBe(before);

  // Nor does the error cover it when the API can't be reached at all, even
  // where it takes two lines.
  await page.unroute("**/api/v1/posts/*/saved");
  await page.route("**/api/v1/posts/*/saved", (route) => route.abort());
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await save.click();
    await expect(main.getByRole("alert")).toContainText("Couldn't reach BlogRSS.");
    const clear = await article.evaluate((el) => {
      const text = document.createRange();
      text.selectNodeContents(el.querySelector("p") as Element);
      const alert = document.createRange();
      alert.selectNodeContents(document.querySelector("main [role=alert]") as Element);
      return text.getBoundingClientRect().top - alert.getBoundingClientRect().bottom;
    });
    expect(clear, `between error and text at ${width}px`).toBeGreaterThanOrEqual(0);
  }
});

test("a post opened from far down the river starts at its top", async ({ page, feeds }) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  for (let i = 1; i <= 25; i++) {
    await feeds.publish(name, {
      title: `Note ${i}`,
      content: "<p>A line.</p>".repeat(60),
      publishedAt: new Date(Date.UTC(2026, 10, i)).toISOString(),
    });
  }
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Note 1", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Note 1" })).toBeInViewport();
  expect(await page.getByRole("main").evaluate((main) => main.scrollTop)).toBeLessThan(50);
});

test("saving while the post is still refreshing keeps the article on screen", async ({
  page,
  feeds,
}) => {
  await signUp(page);
  const name = await feeds.create("json", "Field Notes");
  await feeds.publish(name, { title: "Pressing flowers" });
  await page.request.post("/api/v1/subscriptions", { data: { url: feeds.url(name) } });
  const posts = (await (await page.request.get("/api/v1/posts")).json()) as PostPage;
  const id = posts.items[0]?.id;

  // The browser's own fetch of the post never answers.
  await page.route(`**/api/v1/posts/${id}`, () => undefined);
  await page.goto(`/posts/${id}`);
  await expect(announcer(page)).toHaveText("Marked as read");
  const view = page.getByRole("main");
  await view.getByRole("button", { name: "Save" }).click();
  await expect(announcer(page)).toHaveText("Saved");
  await expect(view.getByRole("heading", { level: 1, name: "Pressing flowers" })).toBeVisible();
});
