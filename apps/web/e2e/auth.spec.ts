import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { spendLoginLimit } from "./login-limit";

function newReader() {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { name: "Ada Lovelace", email: `ada-${id}@example.com`, password: "correct horse" };
}

type Reader = ReturnType<typeof newReader>;

async function register(page: Page, reader: Reader) {
  await page.getByLabel("Name").fill(reader.name);
  await page.getByLabel("Email").fill(reader.email);
  await page.getByLabel("Password").fill(reader.password);
  await page.getByRole("button", { name: "Create account" }).click();
}

async function logIn(page: Page, reader: Pick<Reader, "email" | "password">) {
  await page.getByLabel("Email").fill(reader.email);
  await page.getByLabel("Password").fill(reader.password);
  await page.getByRole("button", { name: "Log in" }).click();
}

// Next.js also keeps a role="alert" route announcer, outside main.
const formError = (page: Page) => page.getByRole("main").getByRole("alert");

// Every signed-in page has the shell, with its way to the settings: in the
// sidebar, or on a phone in the drawer.
const settingsLink = (page: Page) => page.getByRole("link", { name: "Settings" });
const signedIn = (page: Page, _reader: Reader) =>
  expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();

async function signOut(page: Page) {
  const menu = page.getByRole("button", { name: "Open menu" });
  if (await menu.isVisible()) await menu.click();
  await settingsLink(page).click();
  await page.getByRole("button", { name: "Sign out" }).click();
}

/**
 * Opens an app page without a live session. It goes by way of /renew, which
 * moves on before its load event, so waiting for that would be an error.
 */
const openSignedOut = (page: Page, path: string) => page.goto(path, { waitUntil: "commit" });

test("a visitor registers, signs out and logs back in", async ({ page, expectAccessible }) => {
  const reader = newReader();

  await page.goto("/register");
  await expectAccessible(page);
  await register(page, reader);
  await expect(page).toHaveURL("/");
  await signedIn(page, reader);
  await expectAccessible(page);
  await signOut(page);
  await expect(page).toHaveURL(/\/login/);
  await expectAccessible(page);

  // Back goes to the river's address, which signed out is the landing page.
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(settingsLink(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: /A feed reader/ })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Log in" }).first().click();
  await expect(page).toHaveURL("/login");

  await logIn(page, reader);
  await expect(page).toHaveURL("/");
  await signedIn(page, reader);
});

test("an app page opened without a session goes to login and comes back after it", async ({
  page,
}) => {
  const reader = newReader();
  await page.goto("/register");
  await register(page, reader);
  await signedIn(page, reader);
  await page.context().clearCookies();

  // (/ itself is the landing page for a visitor with no session.)
  await openSignedOut(page, "/saved?from=bookmark");
  await expect(page).toHaveURL(/\/login\?next=%2Fsaved%3Ffrom%3Dbookmark$/);
  await logIn(page, reader);
  await expect(page).toHaveURL("/saved?from=bookmark");
  await signedIn(page, reader);
});

/**
 * Signs up, then ends the session behind the open page's back. The page asks
 * for something, is turned down and tries to renew; the answer to that waits
 * until the returned function is called.
 */
async function loseSession(page: Page) {
  const reader = newReader();
  await page.goto("/register");
  await register(page, reader);
  await signedIn(page, reader);

  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/v1/auth/refresh", async (route) => {
    await held;
    await route.continue();
  });
  const renewing = page.waitForRequest("**/api/v1/auth/refresh");
  await page.context().clearCookies();
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await renewing;
  return answer;
}

test("a page still open when the session is lost doesn't take over from the page being opened", async ({
  page,
}) => {
  const answerRenewal = await loseSession(page);

  // The reader opens a bookmark (an app page: / would be the landing page), and it's slow to answer. Meanwhile the old
  // page finds out that the session is gone.
  let answerBookmark = () => {};
  const bookmark = new Promise<void>((resolve) => {
    answerBookmark = resolve;
  });
  await page.route("/saved?from=bookmark", async (route) => {
    await bookmark;
    await route.continue();
  });
  const asked = page.waitForRequest("/saved?from=bookmark");
  const opening = page.goto("/saved?from=bookmark").catch(() => null);
  await asked;
  const turnedDown = page.waitForResponse("**/api/v1/auth/refresh");
  answerRenewal();
  await turnedDown;
  // Time for the old page to act on that, if it's going to.
  await page.waitForTimeout(500);
  answerBookmark();
  await opening;
  await expect(page).toHaveURL(/\/login\?next=%2Fsaved%3Ffrom%3Dbookmark$/);
});

test("a page still open when the session is lost goes to login if the page being opened never comes", async ({
  page,
}) => {
  await page.clock.install();
  const answerRenewal = await loseSession(page);
  // No content: the browser stays on the page it has.
  await page.route("/?from=bookmark", (route) => route.fulfill({ status: 204 }));
  await page.goto("/?from=bookmark").catch(() => null);
  const turnedDown = page.waitForResponse("**/api/v1/auth/refresh");
  answerRenewal();
  await turnedDown;
  await page.clock.runFor(10_000);
  await expect(page).toHaveURL(/\/login\?next=%2F$/);
});

test("a reader idle for more than 15 minutes lands on the page without seeing login", async ({
  page,
}) => {
  const reader = newReader();
  await page.goto("/register");
  await register(page, reader);
  await signedIn(page, reader);

  // After 15 minutes the access cookie expires; the refresh token is still good.
  await page.context().clearCookies({ name: "blogrss_access" });
  const visited: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
  });

  await openSignedOut(page, "/?from=bookmark");
  await expect(page).toHaveURL("/?from=bookmark");
  await signedIn(page, reader);
  expect(visited).not.toContain("/login");
});

test("a visitor who was never signed in goes straight to login, not through renewal", async ({
  page,
}) => {
  const visited: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
  });

  await page.goto("/unread");

  await expect(page).toHaveURL(/\/login\?next=%2Funread$/);
  await expect(page.getByRole("heading", { name: "Signing you back in" })).toHaveCount(0);
  expect(visited).not.toContain("/renew");
});

test("a renewal that can't reach the API says so and tries again, without sending the reader to login", async ({
  page,
}) => {
  const reader = newReader();
  await page.goto("/register");
  await register(page, reader);
  await signedIn(page, reader);
  await page.context().clearCookies({ name: "blogrss_access" });
  await page.route("**/api/v1/auth/refresh", (route) => route.abort("internetdisconnected"));

  await openSignedOut(page, "/?from=bookmark");

  await expect(page.getByRole("alert").filter({ hasText: "Couldn't reach BlogRSS" })).toBeVisible();
  await expect(page).toHaveURL(/\/renew/);
  await page.unroute("**/api/v1/auth/refresh");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page).toHaveURL("/?from=bookmark");
  await signedIn(page, reader);
});

test("signing out while the API can't be reached still signs out on this device", async ({
  page,
}) => {
  const reader = newReader();
  await page.goto("/register");
  await register(page, reader);
  await signedIn(page, reader);
  await page.route("**/api/v1/auth/logout", (route) => route.abort("internetdisconnected"));

  await signOut(page);

  await expect(page).toHaveURL(/\/login/);
  const names = (await page.context().cookies()).map((c) => c.name);
  expect(names.filter((n) => n.startsWith("blogrss_") && n !== "blogrss_prefs")).toEqual([]);
  // Nothing left to renew: / is the landing page.
  await page.goto("/");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /A feed reader/ })).toBeVisible();
});

test("register and login show the API's errors next to the form", async ({ page }) => {
  const reader = newReader();
  const password = page.getByLabel("Password");
  const email = page.getByLabel("Email");

  // An error about one field is that field's: marked invalid and its description.
  await page.goto("/register");
  await register(page, { ...reader, password: "short" });
  await expect(formError(page)).toHaveText("Password must be at least 8 characters");
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription("Password must be at least 8 characters");
  await expect(email).not.toHaveAttribute("aria-invalid");
  await expect(page).toHaveURL("/register");

  await register(page, reader);
  await signedIn(page, reader);
  await signOut(page);

  await page.getByRole("link", { name: "Create an account" }).click();
  await register(page, reader);
  await expect(formError(page)).toHaveText("An account with this email already exists");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("An account with this email already exists");
  await expect(password).not.toHaveAttribute("aria-invalid");

  await page.getByRole("link", { name: "Log in" }).click();
  await logIn(page, { ...reader, password: "wrong password" });
  // Not one field's fault: said once, for the whole form.
  await expect(formError(page)).toHaveText("Email or password is incorrect");
  await expect(password).not.toHaveAttribute("aria-invalid");
});

test("too many login attempts say when to try again", async ({ page }) => {
  test.slow();
  // The page's own login is sent again until the API turns it down, and the
  // page gets that answer: waiting for a later click to be turned down would
  // give the limit time to refill.
  await page.route("**/api/v1/auth/login", async (route) => {
    await route.fulfill({ response: await spendLoginLimit(() => route.fetch()) });
  });

  await page.goto("/login");
  // As long as the passwords take to check, not the 5 seconds toHaveText gives.
  const answered = page.waitForResponse("**/api/v1/auth/login");
  await logIn(page, { email: "nobody@example.com", password: "wrong password" });
  await answered;
  await expect(formError(page)).toHaveText(/^Too many attempts, try again in [1-6] seconds?$/);
});

/** Holds the page's scripts back, as a slow network would, until released. */
async function holdScripts(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  return release;
}

/** Every address the page asks for, the credentials' usual way into a log. */
function requestedUrls(page: Page) {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
}

for (const path of ["/register", "/login"] as const) {
  test(`${path} sent before the page's scripts load keeps the password out of the URL and still goes through`, async ({
    page,
    playwright,
    baseURL,
  }) => {
    const reader = newReader();
    if (path === "/login") {
      // Registered elsewhere, so this page has no session yet.
      const elsewhere = await playwright.request.newContext({ baseURL });
      const res = await elsewhere.post("/api/v1/auth/register", { data: reader });
      expect(res.status(), await res.text()).toBe(201);
      await elsewhere.dispose();
    }
    const urls = requestedUrls(page);
    const release = await holdScripts(page);
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await (path === "/register" ? register : logIn)(page, reader);
    // Time for a native submit to leave, if there is one.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(path);
    await expect(page.getByLabel("Email")).toHaveValue(reader.email);

    release();
    await signedIn(page, reader);
    await expect(page).toHaveURL("/");
    expect(urls.filter((url) => /password|correct|ada-/i.test(url))).toEqual([]);
  });
}

test("a login sent before the page's scripts load still shows why it failed", async ({ page }) => {
  const reader = newReader();
  const release = await holdScripts(page);
  await page.goto("/login?next=%2Fsaved", { waitUntil: "domcontentloaded" });
  await logIn(page, reader);
  release();
  await expect(formError(page)).toHaveText("Email or password is incorrect");
  await expect(page.getByLabel("Email")).toHaveValue(reader.email);
  await expect(page).toHaveURL("/login?next=%2Fsaved");
});
