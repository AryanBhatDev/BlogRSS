/**
 * The one way the browser talks to the API. Requests go to this site's own
 * /api/v1, which the web server proxies to the Go API, so the httpOnly
 * session cookies travel with them; the app never sees those tokens. A write
 * repeats the CSRF cookie in a header, which another site couldn't do.
 *
 * A 401 means the 15-minute access token has expired, a 403 with the code
 * "csrf" that the CSRF cookie is gone. The client renews the session once
 * (every request in flight waits on the same renewal) and retries. Only a 401
 * from the renewal means the session is over: then it calls onSessionLost
 * once. If the renewal can't reach the API or the API fails, the request fails
 * with that error and the reader stays where they are.
 */

import { CSRF_COOKIE, readCookie } from "../cookies";

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 when the API couldn't be reached at all. */
    readonly status: number,
    /** The API's machine-readable code, when it sends one ("csrf"). */
    readonly code?: string,
    /** The request body's field the error is about, when it is about one ("email"). */
    readonly field?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * For a delete: a 404 means it's already gone (in another tab, perhaps),
 * which is what the reader asked for. Any other error is thrown on.
 */
export function goneAlready(error: unknown): void {
  if (!(error instanceof ApiError && error.status === 404)) throw error;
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
    const csrf = readCookie(CSRF_COOKIE);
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

  /** True when renewed, false when the session is over; throws when it can't tell. */
  async function refresh(): Promise<boolean> {
    const res = await send("POST", "/auth/refresh");
    if (res.status === 401) return false;
    if (!res.ok) throw await toError(res);
    return true;
  }

  /**
   * Renews the session; concurrent callers share one refresh. False when the
   * session is over; rejects with an ApiError when the API couldn't say.
   */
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
    if ((await needsRenewal(res)) && !NO_RENEW.includes(path)) {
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

/** An expired access token (401) or a missing CSRF token (403 "csrf"); no other 403. */
async function needsRenewal(res: Response): Promise<boolean> {
  if (res.status === 401) return true;
  if (res.status !== 403) return false;
  return (await toError(res.clone())).code === "csrf";
}

async function toError(res: Response): Promise<ApiError> {
  let message = GENERIC_ERROR;
  let code: string | undefined;
  let field: string | undefined;
  try {
    const body = (await res.json()) as { error?: unknown; code?: unknown; field?: unknown };
    if (typeof body.error === "string" && body.error) message = body.error;
    if (typeof body.code === "string") code = body.code;
    if (typeof body.field === "string") field = body.field;
  } catch {
    // Not JSON: keep the generic message.
  }
  return new ApiError(message, res.status, code, field);
}
