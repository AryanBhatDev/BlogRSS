import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { FEEDS_ORIGIN } from "./ports";

export { expect };

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [1440, 390] as const;
const SCHEMES = ["light", "dark"] as const;

export type FeedFormat = "rss" | "atom" | "json";

export interface FeedItem {
  title: string;
  /** Defaults to a page on the feed server. */
  url?: string;
  /** HTML. */
  content?: string;
  /** The author's name (JSON Feed and Atom only). */
  author?: string;
  /** RFC 3339. Defaults to now. */
  publishedAt?: string;
  /** HTML body of the item's article page. Defaults to its content. */
  page?: string;
  enclosures?: { url: string; type: string; length: number }[];
}

export interface Feeds {
  /** The URL the API should be given to follow a feed. */
  url(name: string): string;
  /** A small square image on the feed server, for post thumbnails. */
  imageUrl(name: string): string;
  /** A new, empty feed only this test uses; returns its name. */
  create(format: FeedFormat, title?: string): Promise<string>;
  /** Adds an item to the top of a feed while the test runs. */
  publish(name: string, item: FeedItem): Promise<void>;
  /** From now on the feed answers 500. */
  fail(name: string): Promise<void>;
}

interface Fixtures {
  /**
   * Runs axe at 1440 and 390 wide, in light and dark, and expects no
   * violations. Pass `widths` for something that exists at one width only.
   */
  expectAccessible: (page: Page, widths?: readonly number[]) => Promise<void>;
  feeds: Feeds;
}

let testsInWorker = 0;

export const test = base.extend<Fixtures>({
  // Every test is a different reader to the API's login rate limit: the web
  // app's proxy forwards this address, and the API trusts the proxy. Without
  // it the whole suite would share one limit of 10 logins a minute.
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, testInfo) => {
    testsInWorker += 1;
    // Not parallelIndex: the worker that replaces one after a failure has the
    // same, and would start again on addresses with attempts already spent.
    const ip = `198.18.${testInfo.workerIndex % 256}.${testsInWorker % 256}`;
    await use({ "X-Forwarded-For": ip, ...extraHTTPHeaders });
  },

  // page.request writes to the API as the app does, repeating the CSRF cookie.
  page: async ({ page, context }, use) => {
    for (const method of ["post", "put", "patch", "delete"] as const) {
      const send = page.request[method].bind(page.request);
      page.request[method] = async (url, options) => {
        const csrf = (await context.cookies()).find((c) => c.name === "blogrss_csrf");
        const headers = { ...(csrf && { "X-CSRF-Token": csrf.value }), ...options?.headers };
        return send(url, { ...options, headers });
      };
    }
    await use(page);
  },

  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads fixture dependencies from this pattern.
  expectAccessible: async ({}, use) => {
    await use(async (page, widths = WIDTHS) => {
      const height = page.viewportSize()?.height ?? 900;
      const found: string[] = [];
      for (const width of widths) {
        for (const colorScheme of SCHEMES) {
          await page.setViewportSize({ width, height });
          await page.emulateMedia({ colorScheme });
          // Check what the reader ends up with: colours transition when the
          // scheme flips, and a dialog that has just opened is still fading
          // in, see-through. Loops (a spinner, the skeleton) never settle.
          await page.evaluate(() =>
            Promise.all(
              document
                .getAnimations()
                .filter((a) => a.playState === "running")
                .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
                .map((a) => a.finished.catch(() => undefined)),
            ),
          );
          const { violations } = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
          for (const v of violations) {
            const targets = v.nodes.map((n) => n.target.join(" ")).join(", ");
            found.push(`${width}px ${colorScheme}: ${v.id} (${v.impact}) ${v.help} at ${targets}`);
          }
        }
      }
      expect(found, "axe violations").toEqual([]);
    });
  },

  feeds: async ({ request }, use, testInfo) => {
    let n = 0;
    await use({
      url: (name) => `${FEEDS_ORIGIN}/feeds/${name}`,
      imageUrl: (name) => `${FEEDS_ORIGIN}/images/${name}.svg`,
      async create(format, title) {
        n += 1;
        const name = `t${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}-${n}.${format}`;
        const res = await request.post(`${FEEDS_ORIGIN}/_control/feeds/${name}`, {
          data: { title: title ?? `Test feed ${n}` },
        });
        expect(res.status(), await res.text()).toBe(201);
        return name;
      },
      async publish(name, item) {
        const res = await request.post(`${FEEDS_ORIGIN}/_control/feeds/${name}/items`, {
          data: item,
        });
        expect(res.status(), await res.text()).toBe(201);
      },
      async fail(name) {
        const res = await request.post(`${FEEDS_ORIGIN}/_control/feeds/${name}/fail`);
        expect(res.status(), await res.text()).toBe(201);
      },
    });
  },
});
