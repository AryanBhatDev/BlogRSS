import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const hero = (page: Page) => page.getByRole("heading", { level: 1, name: /A feed reader/ });
const frame = (page: Page) => page.locator(".lp-demo");
const step = (page: Page) => frame(page).getAttribute("data-step");

/** Waits until the hero's loop reaches `name`, or fails. */
const reach = (page: Page, name: string) =>
  expect.poll(() => step(page), { timeout: 15_000 }).toBe(name);

test("a visitor with no session sees the landing page at /", async ({ page, expectAccessible }) => {
  const response = await page.goto("/");
  await expect(page).toHaveURL("/");
  await expect(hero(page)).toBeVisible();
  expect(response?.headers()["cache-control"]).toContain("private");
  await expectAccessible(page);
});

test("a signed-in reader at / gets the river, not the landing page", async ({ page }) => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await page.goto("/register");
  await page.getByLabel("Name").fill("Lin");
  await page.getByLabel("Email").fill(`lin-${id}@example.com`);
  await page.getByLabel("Password").fill("correct horse");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
  await expect(hero(page)).toHaveCount(0);
});

test("the calls to action go to register and login", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Start free" }).first().click();
  await expect(page).toHaveURL("/register");
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Log in" }).first().click();
  await expect(page).toHaveURL("/login");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the menu opens full screen and leads to register", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "BlogRSS" });
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Start free" }).click();
    await expect(page).toHaveURL("/register");
  });

  test("closing the menu gives focus back to its button", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Open menu" });
    await button.click();
    await expect(page.getByRole("dialog", { name: "BlogRSS" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "BlogRSS" })).toHaveCount(0);
    await expect(button).toBeFocused();
  });
});

test("the hero's loop plays, then stops with its pause button and off screen", async ({ page }) => {
  await page.goto("/");
  await reach(page, "pill");
  await expect(frame(page).getByText("3 new posts")).toBeVisible();
  await reach(page, "arrived");
  await expect(frame(page).getByText("Feeds that tell you when to come back")).toBeVisible();

  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Pause animations" }).click();
  const paused = await step(page);
  await page.waitForTimeout(3500);
  expect(await step(page)).toBe(paused);

  await page.getByRole("button", { name: "Play animations" }).click();
  await expect.poll(() => step(page), { timeout: 6000 }).not.toBe(paused);

  // Off screen it rests where it is.
  await page.locator("#faq").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const away = await step(page);
  await page.waitForTimeout(3500);
  expect(await step(page)).toBe(away);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the hero shows its finished state and nothing loops", async ({ page }) => {
    await page.goto("/");
    await expect(frame(page)).toHaveAttribute("data-step", "read");
    await expect(frame(page).getByText("Feeds that tell you when to come back")).toBeVisible();
    await expect(frame(page).getByText("3 new posts")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pause animations" })).toHaveCount(0);
    await page.waitForTimeout(3000);
    await expect(frame(page)).toHaveAttribute("data-step", "read");
    // The hero's entrance doesn't run either.
    const animations = await page
      .locator("[data-enter]")
      .first()
      .evaluate((el) => el.getAnimations().length);
    expect(animations).toBe(0);
  });
});

test("the reading split stops moving once the visitor picks a post", async ({ page }) => {
  await page.goto("/");
  const split = page.locator("#reading");
  await split.scrollIntoViewIfNeeded();
  const choice = split.getByRole("button", { name: /Building a reading nook/ });
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(4500);
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(
    split.getByRole("heading", { name: "Building a reading nook under the stairs" }),
  ).toBeVisible();
});

test("nothing moves while the landing page loads", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[]) {
        if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, `CLS at ${width}`).toBeLessThanOrEqual(0.01);
  }
});

test("the step list drives the Rive explainer, which loads near the screen and plays", async ({
  page,
}) => {
  const wasm: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".wasm")) wasm.push(r.url());
  });
  await page.goto("/");
  const how = page.locator("#how");
  await how.scrollIntoViewIfNeeded();
  const canvas = how.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(how.locator(".lp-explainer")).toHaveAttribute("data-loaded", "true", {
    timeout: 15_000,
  });
  // The runtime comes from this site, not a CDN.
  expect(wasm.length).toBeGreaterThan(0);
  for (const url of wasm) expect(new URL(url).origin).toBe(new URL(page.url()).origin);

  // It plays: the canvas changes on its own.
  const first = await canvas.screenshot();
  await expect.poll(async () => (await canvas.screenshot()).equals(first)).toBe(false);

  // And the steps drive it: step 3 draws something step 1 doesn't.
  const read = how.getByRole("button", { name: /Read it in your own type/ });
  await read.click();
  await expect(read).toHaveAttribute("aria-current", "step");
  await expect(how.locator(".lp-explainer img")).toHaveAttribute("src", /step3-light/);
  await page.waitForTimeout(2_500);
  const step3 = await canvas.screenshot();
  await how.getByRole("button", { name: /Paste a blog/ }).click();
  await page.waitForTimeout(2_500);
  expect((await canvas.screenshot()).equals(step3)).toBe(false);
});

test.describe("the explainer with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the step's poster and never loads Rive", async ({ page }) => {
    let riv = false;
    page.on("request", (r) => {
      if (r.url().endsWith(".riv")) riv = true;
    });
    await page.goto("/");
    const how = page.locator("#how");
    await how.scrollIntoViewIfNeeded();
    await how.getByRole("button", { name: /Posts flow into one river/ }).click();
    const poster = how.locator(".lp-explainer img");
    await expect(poster).toHaveAttribute("src", /step2-light/);
    await expect
      .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    expect(riv).toBe(false);
    await expect(how.locator("canvas")).toHaveCount(0);
  });
});

/** What every loop on the page shows right now. */
const loops = (page: Page) =>
  page.evaluate(() => ({
    hero: document.querySelector(".lp-demo")?.getAttribute("data-step"),
    bento: [...document.querySelectorAll(".lp-cell-stage")].map((c) => c.getAttribute("data-step")),
    explainer: document.querySelector("#how .lp-step[aria-current]")?.textContent,
    split: document.querySelector("#reading .lp-split-item[aria-pressed=true]")?.textContent,
    // Transitions and entrances end; anything still running is a loop.
    running: document.getAnimations().filter((a) => a.playState === "running").length,
  }));

test("one control pauses every loop on the page for the visit, and plays them again", async ({
  page,
}) => {
  // Tall enough that every section is on screen, so every loop would play.
  await page.setViewportSize({ width: 1440, height: 9000 });
  await page.goto("/");
  await page.mouse.move(0, 0);
  const canvas = page.locator("#how canvas");
  await expect(page.locator("#how .lp-explainer")).toHaveAttribute("data-loaded", "true", {
    timeout: 15_000,
  });
  await expect.poll(async () => (await loops(page)).running).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Pause animations" }).click();
  // Paused, each loop rests on its finished state.
  await expect(frame(page)).toHaveAttribute("data-step", "read");
  await expect.poll(async () => (await loops(page)).bento).toEqual(["4", "3", "1", "4", "4", "3"]);
  await expect.poll(async () => (await loops(page)).running).toBe(0);

  // The choice holds for the visit.
  await page.reload();
  await expect(page.getByRole("button", { name: "Play animations" })).toBeVisible();
  await expect(page.locator("#how .lp-explainer")).toHaveAttribute("data-loaded", "true", {
    timeout: 15_000,
  });
  await page.waitForTimeout(1500);
  const still = await loops(page);
  const picture = await canvas.screenshot();
  // Longer than the slowest loop's step (the explainer's 6s).
  await page.waitForTimeout(7000);
  expect(await loops(page)).toEqual(still);
  expect(still.running).toBe(0);
  expect((await canvas.screenshot()).equals(picture)).toBe(true);

  await page.getByRole("button", { name: "Play animations" }).click();
  await expect.poll(async () => (await loops(page)).running).toBeGreaterThan(0);
  await expect
    .poll(async () => (await canvas.screenshot()).equals(picture), { timeout: 5000 })
    .toBe(false);
  // Every loop leaves its resting state again.
  const left = { timeout: 10_000, intervals: [100] };
  await expect.poll(async () => (await loops(page)).hero, left).not.toBe(still.hero);
  await expect.poll(async () => (await loops(page)).explainer, left).not.toBe(still.explainer);
  await expect.poll(async () => (await loops(page)).split, left).not.toBe(still.split);
  for (const [i, rest] of still.bento.entries()) {
    await expect
      .poll(async () => (await loops(page)).bento[i], { ...left, message: `bento cell ${i + 1}` })
      .not.toBe(rest);
  }
});
