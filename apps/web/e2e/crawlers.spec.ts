import { expect, test } from "./fixtures";

const SITE = "https://rss.littlelift.tech";

test("crawlers can read robots.txt, the sitemap and llms.txt without a session", async ({
  request,
}) => {
  const get = async (path: string) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    return response.text();
  };
  const robots = await get("/robots.txt");
  for (const bot of ["Googlebot", "Google-Extended", "GPTBot", "OAI-SearchBot", "ClaudeBot"]) {
    expect(robots).toContain(`User-Agent: ${bot}\n`);
  }
  expect(robots).not.toMatch(/^Disallow: \/$/m);
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(await get("/sitemap.xml")).toContain(`<loc>${SITE}/</loc>`);
  expect(await get("/llms.txt")).toMatch(/^# BlogRSS\n/);
});

test("an unknown .well-known file is missing, not a redirect to login", async ({ request }) => {
  const response = await request.get("/.well-known/ard.json", { maxRedirects: 0 });
  expect(response.status()).toBe(404);
});

test("the landing page names its address and describes itself to machines", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", SITE);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await page.request.get(new URL(image ?? "").pathname)).ok()).toBe(true);
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? "",
  );
  expect(data["@graph"].map((d: { "@type": string }) => d["@type"])).toEqual([
    "WebSite",
    "WebApplication",
    "FAQPage",
  ]);
});
