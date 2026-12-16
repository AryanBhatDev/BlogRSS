import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Folder, PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds, test } from "./fixtures";
import { LONG_TITLE, RTL_TITLE } from "./worst-case";

// Nothing on screen moves unless the reader moved it: every route, loaded
// cold over Slow 4G, at both widths. Set E2E_SHIFTS to a folder to keep a
// report and a video with every shift outlined in red.

const KEEP = process.env.E2E_SHIFTS;
test.use({ video: KEEP ? "on" : "off" });
test.describe.configure({ mode: "parallel" });
const MAX_CLS = 0.01;
const SIZES = {
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 } },
} as const;

interface Shift {
  t: number;
  value: number;
  afterInput: boolean;
  moved: string[];
}

declare global {
  interface Window {
    __shifts: Shift[];
  }
}

/** Records every layout shift, and outlines what moved. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    window.__shifts = [];
    const nameOf = (node: Node | null) => {
      const path: string[] = [];
      let el = node instanceof Element ? node : (node?.parentElement ?? null);
      for (; el && path.length < 3; el = el.parentElement) {
        path.unshift([el.tagName.toLowerCase(), ...[...el.classList].slice(0, 2)].join("."));
      }
      return path.join(" > ");
    };
    const at = (r: DOMRectReadOnly) => [r.x, r.y, r.width, r.height].map(Math.round).join(" ");
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as unknown as {
          startTime: number;
          value: number;
          hadRecentInput: boolean;
          sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[];
        };
        window.__shifts.push({
          t: Math.round(e.startTime),
          value: e.value,
          afterInput: e.hadRecentInput,
          moved: e.sources.map(
            (s) => `${nameOf(s.node)} [${at(s.previousRect)}] -> [${at(s.currentRect)}]`,
          ),
        });
        for (const s of e.sources) {
          const r = s.currentRect;
          const box = document.createElement("div");
          box.style.cssText = `position:fixed;z-index:9999;pointer-events:none;border:3px solid red;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;
          document.documentElement.append(box);
          setTimeout(() => box.remove(), 1000);
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

/** DevTools' Slow 4G with the cache off, and a slower processor on a phone. */
async function slow(page: Page, mobile: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 562.5,
    downloadThroughput: ((1.6 * 1000 * 1000) / 8) * 0.9,
    uploadThroughput: ((750 * 1000) / 8) * 0.9,
  });
  if (mobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

/** Cumulative layout shift as Chrome scores it: the worst 5s window with no 1s gap. */
function cls(shifts: Shift[]) {
  let worst = 0;
  let sum = 0;
  let start = 0;
  let last = Number.NEGATIVE_INFINITY;
  for (const { t, value, afterInput } of shifts) {
    if (afterInput) continue;
    if (t - last > 1000 || t - start > 5000) {
      sum = 0;
      start = t;
    }
    sum += value;
    last = t;
    worst = Math.max(worst, sum);
  }
  return worst;
}

const report: string[] = [];

async function settle(page: Page) {
  await expect(page.getByRole("status", { name: /^Loading/ })).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(KEEP ? 3000 : 1500);
}

async function score(page: Page, where: string) {
  const shifts = await page.evaluate(() => window.__shifts.splice(0));
  const total = cls(shifts);
  report.push(`## ${where}: ${total.toFixed(4)}`);
  for (const s of shifts) {
    report.push(
      `- ${s.t}ms ${s.value.toFixed(4)}${s.afterInput ? " (after input)" : ""}`,
      ...s.moved.map((m) => `  - ${m}`),
    );
  }
  expect
    .soft(total, `${where}\n${shifts.flatMap((s) => s.moved).join("\n")}`)
    .toBeLessThanOrEqual(MAX_CLS);
  return shifts;
}

/** Two blogs in a folder, enough posts to scroll, pictures with and without a size. */
async function library(page: Page, feeds: Feeds) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await page.request.post("/api/v1/auth/register", {
    data: { name: "Grace Hopper", email: `shift-${id}@example.com`, password: "correct horse" },
  });
  expect(res.status(), await res.text()).toBe(201);
  const folder = (await (
    await page.request.post("/api/v1/folders", { data: { name: "Design" } })
  ).json()) as Folder;

  const name = await feeds.create("atom", "Field Notes");
  const photo = feeds.imageUrl("1600x900");
  const text = "<p>A paragraph long enough to wrap over a few lines on a phone screen.</p>";
  for (let i = 0; i < 34; i++) {
    await feeds.publish(name, {
      title: i % 5 === 0 ? "" : i % 5 === 1 ? LONG_TITLE : i % 5 === 2 ? RTL_TITLE : `Post ${i}`,
      author: "Mary Delany",
      content: i % 3 === 0 ? `<p><img src="${photo}"></p>${text}` : text.repeat(i % 5),
      publishedAt: new Date(Date.now() - i * 3_600_000).toISOString(),
    });
  }
  await feeds.publish(name, {
    title: "Pictures",
    author: "Mary Delany",
    content: `<p><img src="${photo}" alt="A field"></p>${text}<p><img src="${feeds.imageUrl("600x900")}" alt="A flower"></p>${text.repeat(12)}<figure><img src="${photo}" width="1600" height="900" alt=""><figcaption>Sized</figcaption></figure>${text}`,
  });
  const sub = (await (
    await page.request.post("/api/v1/subscriptions", {
      data: { url: feeds.url(name), folderId: folder.id },
    })
  ).json()) as Subscription;
  await page.request.post("/api/v1/subscriptions", {
    data: { url: feeds.url("slow-web.atom") },
  });
  const posts = (await (
    await page.request.get(`/api/v1/posts?feedId=${sub.feed.id}`)
  ).json()) as PostPage;
  const post = (title: string) => posts.items.find((p) => p.title === title)?.id;
  await page.request.put(`/api/v1/posts/${post("Pictures")}/saved`);
  return { folder, sub, pictures: post("Pictures"), long: post(LONG_TITLE), rtl: post(RTL_TITLE) };
}

for (const [size, use] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use(use);

    test(`nothing moves while a page loads (${size})`, async ({ page, feeds }) => {
      test.setTimeout(300_000);
      await watch(page);
      const mobile = size === "mobile";
      await slow(page, mobile);
      const visit = async (where: string, path: string) => {
        await page.goto(path);
        await settle(page);
        await score(page, `${where} (${size})`);
      };
      await visit("landing", "/");
      await visit("login", "/login");
      await visit("register", "/register");

      const { folder, sub, pictures, long, rtl } = await library(page, feeds);
      await visit("all", "/");
      await visit("unread", "/unread");
      await visit("saved", "/saved");
      await visit("folder", `/folders/${folder.id}`);
      await visit("feed", `/feeds/${sub.feed.id}`);
      await visit("pictures", `/posts/${pictures}`);
      await visit("long post", `/posts/${long}`);
      await visit("rtl post", `/posts/${rtl}`);
      await visit("missing post", "/posts/00000000-0000-4000-8000-000000000000");
      await visit("search", "/search");
      await visit("results", "/search?q=paragraph");
      await visit("no results", "/search?q=xylophone");
      await visit("subscriptions", "/subscriptions");
      await visit("settings", "/settings");
      await visit("missing page", "/nothing-here");

      // The same with every preference away from its default.
      const prefs = encodeURIComponent("dusk.dark.lg.wide.serif.off.rail");
      await page
        .context()
        .addCookies([{ name: "blogrss_prefs", value: prefs, url: new URL(page.url()).origin }]);
      await visit("all, own preferences", "/");
      await visit("post, own preferences", `/posts/${long}`);
      await visit("settings, own preferences", "/settings");
    });

    test(`an error leaves the sign-in form where it was (${size})`, async ({ page }) => {
      for (const [path, submit] of [
        ["/login", "Log in"],
        ["/register", "Create account"],
      ] as const) {
        await page.goto(path);
        const button = page.getByRole("button", { name: submit });
        const before = await button.boundingBox();
        await page.getByLabel("Email").fill("nobody@example.com");
        await page.getByLabel("Password").fill("short");
        await button.click();
        await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
        expect(await button.boundingBox(), path).toEqual(before);
      }
    });

    test(`nothing moves by itself while reading (${size})`, async ({ page, feeds }) => {
      test.setTimeout(180_000);
      const { pictures } = await library(page, feeds);
      await watch(page);
      await slow(page, size === "mobile");
      await page.goto("/");
      await settle(page);
      await score(page, `flow: all (${size})`);

      const main = page.locator("main");
      for (const by of [600, 600, 2000]) {
        await main.hover();
        await main.evaluate((el, y) => el.scrollBy(0, y), by);
        await page.waitForTimeout(700);
      }
      await settle(page);
      await score(page, `flow: scroll to the next page (${size})`);

      await main.evaluate((el) => el.scrollTo(0, 0));
      await page.getByRole("link", { name: "Pictures" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Pictures" })).toBeVisible();
      await settle(page);
      await score(page, `flow: open a post (${size})`);

      await page.getByRole("button", { name: "Save", exact: true }).click();
      await settle(page);
      await page.getByRole("button", { name: "Mark unread" }).click();
      await settle(page);
      await score(page, `flow: save, mark unread (${size})`);

      for (let i = 0; i < 6; i++) {
        await main.evaluate((el) => el.scrollBy(0, 400));
        await page.waitForTimeout(400);
      }
      await settle(page);
      await score(page, `flow: scroll past pictures (${size})`);
      expect(pictures).toBeTruthy();
    });
  });
}

test.afterEach(({ browserName: _ }, testInfo) => {
  if (!KEEP) return;
  const name = testInfo.title.replace(/[^\w]+/g, "-");
  writeFileSync(`${KEEP}/${name}.md`, `${report.splice(0).join("\n")}\n`);
});
