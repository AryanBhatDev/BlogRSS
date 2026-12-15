/**
 * The one way the browser talks to the API. Requests go to this site's own
 * /api/v1, which the web server proxies to the Go API, so the httpOnly
 * session cookies travel with them; the app never sees a token.
 *
 * A 401 means the 15-minute access token has expired. The client renews the
 * session once (every request in flight waits on the same renewal, because a
 * refresh token used twice revokes the whole session) and retries. If the
 * session can't be renewed, it calls onSessionLost once.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Seconds until the API accepts another attempt (429 only). */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiClientOptions {
  fetch?: typeof fetch;
  /** The session is gone: send the reader to login. */
  onSessionLost: () => void;
}

const BASE = "/api/v1";
// Endpoints whose 401 means "wrong credentials" or "no session", not "renew".
const NO_RENEW = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

export function createApiClient({ fetch: fetchImpl = fetch, onSessionLost }: ApiClientOptions) {
  let renewing: Promise<boolean> | null = null;
  let lost = false;

  function send(method: string, path: string, body?: unknown, signal?: AbortSignal) {
    return fetchImpl(BASE + path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      signal,
    });
  }

  async function refresh(): Promise<boolean> {
    const res = await send("POST", "/auth/refresh").catch(() => null);
    return res?.ok ?? false;
  }

  /** Renews the session; concurrent callers share one refresh. */
  function renew(): Promise<boolean> {
    renewing ??= withTabLock(refresh).finally(() => {
      renewing = null;
    });
    return renewing;
  }

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    let res = await send(method, path, body, signal);
    if (res.status === 401 && !NO_RENEW.includes(path)) {
      if (await renew()) {
        res = await send(method, path, body, signal);
      } else {
        if (!lost) {
          lost = true;
          onSessionLost();
        }
        throw await toError(res);
      }
    }
    if (!res.ok) throw await toError(res);
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    get: <T>(path: string) => request<T>("GET", path),
    post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
      request<T>("POST", path, body, signal),
    patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
    put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
    delete: <T>(path: string) => request<T>("DELETE", path),
    /** Renews the session now; false if it can't be. */
    renew,
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

async function toError(res: Response): Promise<ApiError> {
  let message = "Something went wrong. Try again.";
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error) message = body.error;
  } catch {
    // Not JSON: keep the generic message.
  }
  const retryAfter = Number(res.headers.get("Retry-After")) || undefined;
  return new ApiError(message, res.status, retryAfter);
}

// Tabs share the session cookies, so two tabs refreshing at once would use
// one refresh token twice. Run refreshes one at a time across tabs: the
// second reads the cookie the first one rotated.
function withTabLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? (locks.request("blogrss-session-refresh", fn) as Promise<T>) : fn();
}
