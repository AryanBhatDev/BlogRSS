import { type ChildProcess, spawn } from "node:child_process";
import { createServer, request as forward, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "./fixtures";
import { API_ORIGIN } from "./ports";

// Server-rendered pages fetch from the API on the web server, out of the
// browser's reach. So these run a second web server on the same build, whose
// API calls go through a stand-in that can fail them, as a down API would.

let failing: (path: string) => boolean = () => false;
let apiStandIn: Server;
let web: ChildProcess;
let webOrigin: string;

async function freePort() {
  const server = createServer().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test.beforeAll(async () => {
  test.setTimeout(60_000);
  apiStandIn = createServer((req, res) => {
    if (failing(req.url ?? "")) {
      // As if nothing were listening: the connection just ends.
      req.socket.destroy();
      return;
    }
    const target = new URL(req.url ?? "/", API_ORIGIN);
    const upstream = forward(target, { method: req.method, headers: req.headers }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    });
    req.pipe(upstream);
  }).listen(0);
  await new Promise((resolve) => apiStandIn.once("listening", resolve));
  const apiPort = (apiStandIn.address() as AddressInfo).port;

  const port = await freePort();
  webOrigin = `http://localhost:${port}`;
  web = spawn("pnpm", ["exec", "next", "start", "--port", String(port)], {
    env: { ...process.env, API_ORIGIN: `http://127.0.0.1:${apiPort}` },
    stdio: "ignore",
  });
  await expect
    .poll(
      () =>
        fetch(`${webOrigin}/login`).then(
          (r) => r.status,
          () => 0,
        ),
      { timeout: 45_000 },
    )
    .toBe(200);
});

test.afterAll(() => {
  web?.kill();
  apiStandIn?.close();
});

function newReader() {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { name: "Ada", email: `ada-${id}@example.com`, password: "correct horse" };
}

test("an unreachable API shows an error and a retry, not a blank page", async ({ page }) => {
  failing = () => false;
  // Cookies don't depend on the port: a session from the real app works here.
  expect((await page.request.post("/api/v1/auth/register", { data: newReader() })).status()).toBe(
    201,
  );
  failing = () => true;

  await page.goto(`${webOrigin}/`);

  const alert = page.getByRole("alert").filter({ hasText: "Couldn't reach BlogRSS" });
  await expect(alert).toBeVisible();
  failing = () => false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("a post that can't be loaded keeps the sidebar and offers a retry", async ({ page }) => {
  failing = () => false;
  expect((await page.request.post("/api/v1/auth/register", { data: newReader() })).status()).toBe(
    201,
  );
  failing = (path) => path.startsWith("/api/v1/posts/");

  await page.goto(`${webOrigin}/posts/00000000-0000-4000-8000-000000000000`);

  const alert = page.getByRole("alert").filter({ hasText: "Couldn't reach BlogRSS" });
  await expect(alert).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
  failing = () => false;
  await alert.getByRole("button", { name: "Try again" }).click();
  // The id is nobody's post: the page now answers as it should.
  await expect(page.getByRole("heading", { name: "This post isn't available" })).toBeVisible();
});
