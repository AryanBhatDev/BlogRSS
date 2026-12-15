import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { spendLoginLimit } from "./login-limit";

// The browser calls the API on the web app's own origin; these run fetch() in
// the page, as the app's client code will.
async function call(page: Page, method: string, path: string, body?: unknown) {
  const csrf = (await page.context().cookies()).find((c) => c.name === "blogrss_csrf")?.value;
  return page.evaluate(
    async ({ method, path, body, csrf }) => {
      const res = await fetch(path, {
        method,
        headers: {
          ...(body !== undefined && { "Content-Type": "application/json" }),
          ...(csrf && { "X-CSRF-Token": csrf }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : null };
    },
    { method, path, body, csrf },
  );
}

function newReader() {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { name: "Ada", email: `ada-${id}@example.com`, password: "correct horse" };
}

test("session cookies pass through the /api proxy in both directions", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  const reader = newReader();

  const signedUp = await call(page, "POST", "/api/v1/auth/register", reader);
  expect(signedUp.status).toBe(201);

  const cookies = await context.cookies();
  const access = cookies.find((c) => c.name === "blogrss_access");
  expect(access, "access cookie set on the web app's origin").toMatchObject({
    domain: "localhost",
    httpOnly: true,
  });
  expect(cookies.some((c) => c.name === "blogrss_refresh")).toBe(true);
  expect(
    cookies.find((c) => c.name === "blogrss_csrf"),
    "CSRF cookie the page can read",
  ).toMatchObject({ path: "/", httpOnly: false });

  const me = await call(page, "GET", "/api/v1/me");
  expect(me).toEqual({ status: 200, body: expect.objectContaining({ email: reader.email }) });

  expect((await call(page, "POST", "/api/v1/auth/refresh")).status).toBe(200);
  expect((await call(page, "POST", "/api/v1/auth/logout")).status).toBe(204);
  expect((await call(page, "GET", "/api/v1/me")).status).toBe(401);
});

test("the API follows feeds served by the local feed server", async ({ page, feeds }) => {
  await page.goto("/login");
  expect((await call(page, "POST", "/api/v1/auth/register", newReader())).status).toBe(201);

  for (const [name, title] of [
    ["field-notes.rss", "Field Notes"],
    ["slow-web.atom", "The Slow Web"],
    ["json-digest.json", "JSON Digest"],
  ] as const) {
    const sub = await call(page, "POST", "/api/v1/subscriptions", { url: feeds.url(name) });
    expect(sub, name).toEqual({ status: 201, body: expect.objectContaining({ title }) });
  }

  const posts = await call(page, "GET", "/api/v1/posts");
  expect(posts.body.items.map((p: { title: string }) => p.title)).toEqual(
    expect.arrayContaining(["Pressing flowers", "Why I still use RSS", "Feeds without XML"]),
  );
});

test("the login limit counts each reader behind the proxy separately", async ({ playwright }) => {
  test.slow();
  // Each context stands in for a different reader's address, which the
  // proxy forwards in X-Forwarded-For.
  const from = (ip: string) =>
    playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
      extraHTTPHeaders: { "X-Forwarded-For": ip },
    });
  const login = { email: "nobody@example.com", password: "wrong password" };

  // New addresses each run, so a repeat doesn't start with a spent limit.
  const host = () => 1 + Math.floor(Math.random() * 254);
  const guesser = await from(`100.64.${host()}.${host()}`);
  await spendLoginLimit(() => guesser.post("/api/v1/auth/login", { data: login }));

  const reader = await from(`100.65.${host()}.${host()}`);
  expect((await reader.post("/api/v1/auth/login", { data: login })).status()).toBe(401);
});
