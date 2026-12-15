/**
 * The one way the browser talks to the API. Requests go to this site's own
 * /api/v1, which the web server proxies to the Go API, so the httpOnly
 * session cookies travel with them; the app never sees those tokens. A write
 * repeats the CSRF cookie in a header, which another site couldn't do.
 *
 * A 401 means the 15-minute access token has expired, a 403 that the CSRF
 * cookie is gone. The client renews the session once (every request in flight
 * waits on the same renewal) and retries. If the session can't be renewed, it
 * calls onSessionLost once.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 when the API couldn't be reached at all. */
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

/** When nothing better can be said. */
export const GENERIC_ERROR = "Something went wrong. Try again.";

const BASE = "/api/v1";
// Endpoints whose 401 means "wrong credentials" or "no session", not "renew".
const NO_RENEW = ["/auth/login", "/auth/register", "/auth/refresh"];

export function createApiClient({ fetch: fetchImpl = fetch, onSessionLost }: ApiClientOptions) {
  let renewing: Promise<boolean> | null = null;
  let lost = false;

  function send(method: string, path: string, body?: unknown, signal?: AbortSignal) {
    // A file goes as it is, with its own type.
    const json = body !== undefined && !(body instanceof Blob);
    const headers: Record<string, string> = {};
    if (json) headers["Content-Type"] = "application/json";
    const csrf = csrfToken();
    if (method !== "GET" && csrf) headers["X-CSRF-Token"] = csrf;
    return fetchImpl(BASE + path, {
      method,
      headers,
      body: json ? JSON.stringify(body) : (body as Blob | undefined),
      credentials: "same-origin",
      signal,
    }).catch((e: unknown) => {
      // Cancelled on purpose: the caller knows.
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new ApiError("Couldn't reach BlogRSS. Check your connection and try again.", 0);
    });
  }

  async function refresh(): Promise<boolean> {
    const res = await send("POST", "/auth/refresh").catch(() => null);
    return res?.ok ?? false;
  }

  /** Renews the session; concurrent callers share one refresh. */
  function renew(): Promise<boolean> {
    renewing ??= refresh().finally(() => {
      renewing = null;
    });
    return renewing;
  }

  /** Sends a request, renewing the session if it has expired; throws on an error answer. */
  async function answer(
    method: string,
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<Response> {
    let res = await send(method, path, body, signal);
    if ((res.status === 401 || res.status === 403) && !NO_RENEW.includes(path)) {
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
    return res;
  }

  async function request<T>(...args: Parameters<typeof answer>): Promise<T> {
    const text = await (await answer(...args)).text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    get: <T>(path: string) => request<T>("GET", path),
    post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
      request<T>("POST", path, body, signal),
    patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
    put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
    delete: <T>(path: string) => request<T>("DELETE", path),
    /** Reads a file. A plain link would save the error as the file if the session had expired. */
    download: async (path: string) => (await answer("GET", path)).blob(),
    /** Renews the session now; false if it can't be. */
    renew,
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

async function toError(res: Response): Promise<ApiError> {
  let message = GENERIC_ERROR;
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error) message = body.error;
  } catch {
    // Not JSON: keep the generic message.
  }
  const retryAfter = Number(res.headers.get("Retry-After")) || undefined;
  return new ApiError(message, res.status, retryAfter);
}

function csrfToken(): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie.match(/(?:^|; )blogrss_csrf=([^;]+)/)?.[1];
}
