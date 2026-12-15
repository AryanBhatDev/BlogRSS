import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";

// A stand-in for the Go API behind the /api proxy, answering the way
// apps/api/handler_auth.go and middleware.go do: 401 with { error } when the
// access token is missing or expired.
function fakeApi() {
  let accessValid = false;
  let refreshValid = true;
  const calls: string[] = [];
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });

  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    calls.push(`${init?.method ?? "GET"} ${path}`);
    await new Promise((r) => setTimeout(r, 1));
    if (path === "/api/v1/auth/refresh") {
      if (!refreshValid) return json(401, { error: "Session is invalid or has expired" });
      accessValid = true;
      return json(200, { id: "u1", name: "Ada", email: "ada@example.com" });
    }
    if (path === "/api/v1/auth/login") {
      return json(
        429,
        { error: "Too many attempts, try again in 5 seconds" },
        { "Retry-After": "5" },
      );
    }
    // Logout always succeeds, signed in or not.
    if (path === "/api/v1/auth/logout") return new Response(null, { status: 204 });
    if (!accessValid) return json(401, { error: "Not signed in" });
    return json(200, { path });
  });

  return {
    fetch: fetch as unknown as typeof globalThis.fetch,
    calls,
    expireAccess: () => {
      accessValid = false;
    },
    revokeRefresh: () => {
      refreshValid = false;
      accessValid = false;
    },
  };
}

/** The page's cookies, as a script sees them. */
const setCookies = (cookie: string) => vi.stubGlobal("document", { cookie });
afterEach(() => vi.unstubAllGlobals());

describe("the API client", () => {
  it("sends the CSRF token with every write, and not with a read", async () => {
    setCookies("blogrss_prefs=moss; blogrss_csrf=t0k-en_");
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });
    const sentToken = () =>
      new Headers(vi.mocked(api.fetch).mock.lastCall?.[1]?.headers).get("X-CSRF-Token");

    await client.get("/folders");
    expect(sentToken()).toBeNull();
    for (const write of [
      () => client.post("/folders", { name: "News" }),
      () => client.post("/opml", new Blob(["<opml/>"])),
      () => client.put("/posts/p1/read"),
      () => client.patch("/folders/f1", { name: "Later" }),
      () => client.delete("/folders/f1"),
      () => client.post("/auth/logout"),
    ]) {
      await write();
      expect(sentToken()).toBe("t0k-en_");
    }
  });

  it("renews the session when the CSRF token is gone, then sends the new one", async () => {
    setCookies("");
    const sent: string[] = [];
    const client = createApiClient({
      fetch: async (input, init) => {
        const token = new Headers(init?.headers).get("X-CSRF-Token");
        sent.push(`${input} ${token}`);
        if (input === "/api/v1/auth/refresh") {
          setCookies("blogrss_csrf=new");
          return new Response("{}");
        }
        return token === "new"
          ? new Response(null, { status: 204 })
          : new Response('{"error":"CSRF token is missing or wrong","code":"csrf"}', {
              status: 403,
            });
      },
      onSessionLost: vi.fn(),
    });

    await client.put("/posts/p1/saved");

    expect(sent).toEqual([
      "/api/v1/posts/p1/saved null",
      "/api/v1/auth/refresh null",
      "/api/v1/posts/p1/saved new",
    ]);
  });

  it("renews an expired session once for every request in flight, then retries them", async () => {
    const api = fakeApi();
    const onSessionLost = vi.fn();
    const client = createApiClient({ fetch: api.fetch, onSessionLost });

    const answers = await Promise.all([
      client.get("/me"),
      client.get("/subscriptions"),
      client.get("/folders"),
    ]);

    expect(answers).toEqual([
      { path: "/api/v1/me" },
      { path: "/api/v1/subscriptions" },
      { path: "/api/v1/folders" },
    ]);
    expect(api.calls.filter((c) => c === "POST /api/v1/auth/refresh")).toHaveLength(1);
    expect(onSessionLost).not.toHaveBeenCalled();
  });

  it("renews again when the session expires a second time", async () => {
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });

    await client.get("/me");
    api.expireAccess();
    await expect(client.get("/me")).resolves.toEqual({ path: "/api/v1/me" });
    expect(api.calls.filter((c) => c === "POST /api/v1/auth/refresh")).toHaveLength(2);
  });

  it("hands over to login when the session can't be renewed", async () => {
    const api = fakeApi();
    api.revokeRefresh();
    const onSessionLost = vi.fn();
    const client = createApiClient({ fetch: api.fetch, onSessionLost });

    const results = await Promise.allSettled([client.get("/me"), client.get("/folders")]);

    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(onSessionLost).toHaveBeenCalledTimes(1);
  });

  it("keeps the session when renewing can't reach the API, and says so", async () => {
    const onSessionLost = vi.fn();
    const client = createApiClient({
      fetch: async (input) =>
        input === "/api/v1/auth/refresh"
          ? Promise.reject(new TypeError("Failed to fetch"))
          : new Response('{"error":"Not signed in"}', { status: 401 }),
      onSessionLost,
    });

    const failed = await client.get("/me").catch((e: unknown) => e);

    expect(failed).toMatchObject({
      status: 0,
      message: "Couldn't reach BlogRSS. Check your connection and try again.",
    });
    expect(onSessionLost).not.toHaveBeenCalled();
    await expect(client.renew()).rejects.toMatchObject({ status: 0 });
  });

  it("keeps the session when renewing fails on the API's side", async () => {
    const onSessionLost = vi.fn();
    const client = createApiClient({
      fetch: async (input) =>
        input === "/api/v1/auth/refresh"
          ? new Response('{"error":"Something went wrong on our side"}', { status: 500 })
          : new Response('{"error":"Not signed in"}', { status: 401 }),
      onSessionLost,
    });

    await expect(client.get("/me")).rejects.toMatchObject({
      status: 500,
      message: "Something went wrong on our side",
    });
    expect(onSessionLost).not.toHaveBeenCalled();
  });

  it("doesn't renew on a 403 that isn't about the CSRF token", async () => {
    const calls: string[] = [];
    const onSessionLost = vi.fn();
    const client = createApiClient({
      fetch: async (input) => {
        calls.push(String(input));
        return new Response('{"error":"Not allowed"}', { status: 403 });
      },
      onSessionLost,
    });

    await expect(client.delete("/folders/f1")).rejects.toMatchObject({ status: 403 });
    expect(calls).toEqual(["/api/v1/folders/f1"]);
    expect(onSessionLost).not.toHaveBeenCalled();
  });

  it("reports the API's message", async () => {
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });

    const error = await client
      .post("/auth/login", { email: "a@example.com", password: "x" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      message: "Too many attempts, try again in 5 seconds",
    });
    expect(api.calls).not.toContain("POST /api/v1/auth/refresh");
  });

  it("returns nothing for an empty answer", async () => {
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });
    await expect(client.post("/auth/logout")).resolves.toBeUndefined();
  });

  it("sends a file as it is, not as JSON", async () => {
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });
    const file = new Blob(["<opml/>"], { type: "text/x-opml" });

    await client.post("/opml", file);

    const sent = vi.mocked(api.fetch).mock.lastCall?.[1];
    expect(await new Response(sent?.body).text()).toBe("<opml/>");
    expect(new Headers(sent?.headers).get("Content-Type")).not.toBe("application/json");
  });

  it("downloads a file, renewing the session first if it expired", async () => {
    const api = fakeApi();
    const client = createApiClient({ fetch: api.fetch, onSessionLost: vi.fn() });

    const file = await client.download("/opml");

    expect(await file.text()).toBe('{"path":"/api/v1/opml"}');
    expect(api.calls).toContain("POST /api/v1/auth/refresh");
  });

  it("says the API couldn't be reached, not what the browser calls it", async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const client = createApiClient({ fetch, onSessionLost: vi.fn() });

    const failed = await client.get("/posts").catch((e: unknown) => e);

    expect(failed).toBeInstanceOf(ApiError);
    expect(failed).toMatchObject({
      status: 0,
      message: "Couldn't reach BlogRSS. Check your connection and try again.",
    });
  });

  it("leaves a cancelled request as the cancellation it is", async () => {
    const cancelled = new DOMException("The user aborted a request.", "AbortError");
    const client = createApiClient({
      fetch: vi.fn().mockRejectedValue(cancelled),
      onSessionLost: vi.fn(),
    });
    await expect(client.post("/subscriptions", {})).rejects.toBe(cancelled);
  });
});
