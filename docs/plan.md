# BlogRSS plan

The decisions behind BlogRSS, agreed in a design interview on 2026-12-14. Change this file when a decision changes.

## What BlogRSS is

A **reader**. Users subscribe to blogs through their RSS, Atom or JSON feeds and read them in a clean, accessible interface. Nobody writes posts on BlogRSS.

## Repository

- A Turborepo with pnpm workspaces, laid out like Flowbit:
  - `apps/api`: the Go backend (chi, sqlc, goose). A thin `package.json` lets turbo run its tasks.
  - `apps/web`: the Next.js (App Router) frontend.
  - `packages/api-types`: TypeScript types generated from the Go API with `tygo`.
  - `packages/typescript-config`: shared tsconfig.
  - `docs/`: this plan, ADRs, `design/` (design directions) and, later, `rive/`.
- The GitHub repo is renamed to `BlogRSS`. The Go module path is `github.com/AryanBhatDev/blogrss/apps/api`.
- Lint and format: Biome for TypeScript; `gofmt`, `go vet` and `staticcheck` for Go. All run through turbo.

## Work order

1. Restructure into the monorepo (a move with no behaviour change).
2. Docker Postgres for development, plus fixes for the existing bugs.
3. Feed compatibility.
4. Auth.
5. Reader features and the API the frontend needs.
6. The frontend app screens.
7. **Last:** the landing page, built with Rive.

CI/CD and deployment come after the product is built; see [docs/deploy.md](deploy.md).

## Feeds

- Parsing uses `github.com/mmcdole/gofeed`, wrapped in our own `Feed`/`Post` types.
- Formats: RSS 0.9x/1.0/2.0, Atom 0.3/1.0 and JSON Feed. Extensions: `content:encoded`, Dublin Core, Media RSS and iTunes images. Enclosures are stored as data.
- Fields stored per post: `guid`, `author`, `content` (sanitised HTML), `summary`, `image_url`, `categories`, `published_at` (nullable) and `first_seen_at`.
- Identity: `(feed_id, guid)`. When a feed has no GUID, the link is used, then a hash of the title and date.
- A post with a missing or unparseable date is kept and sorted by `first_seen_at`.
- Discovery: a website URL is resolved through `<link rel="alternate">`, then common paths (`/feed`, `/rss.xml`, `/atom.xml`, `/feed.json`, …).
- A feed is validated when added: it is fetched and parsed, and its title, description, site link and icon are stored.
- Fetching:
  - conditional GET (ETag / Last-Modified)
  - a real User-Agent
  - non-2xx responses rejected
  - a 10 MB body cap
  - error count and last error recorded
  - exponential backoff for failing feeds
- Schedule: adaptive per feed, from 15 minutes to 24 hours, based on how often it posts. It honours `ttl`, `sy:updatePeriod`, `Cache-Control` and `Retry-After`, and is stored as `next_fetch_at`.
- HTML is sanitised once at ingest with `bluemonday`. Relative URLs become absolute, links get `rel="noopener noreferrer"` and images get `loading="lazy"`.
- Full article text is fetched on request ("Load full article") with readability extraction, then cached. The web app offers the button when the feed's text looks like an excerpt (short, trailing off, or ending in "Read more": `lib/reading/excerpt.ts`). The API has no excerpt flag: feeds don't say, and the heuristic is the same either side.
- The scraper gives each fetch its own slot and keeps claiming feeds while any are due, so one slow site never holds up the rest.
- Expired refresh tokens are deleted every hour.
- Tests: saved sample feeds for every format and the tricky cases (non-UTF-8, missing dates and GUIDs, relative links, HTML in titles).

## Data model

- `feeds` are shared: one row per URL, created on first subscribe and fetched once however many users follow it. There is no owner.
- `subscriptions` (formerly `feed_follows`) link a user to a feed, with an optional folder, a custom title and a colour.
- Reader state: read/unread per user per post, mark all as read, saved posts and folders.
- OPML import and export.
- Search with Postgres full-text search.
- Lists page by cursor on `(published_at, id)`, with filters for unread, saved, folder, feed and search.

## Auth

- Email and password, hashed with bcrypt.
- An access JWT that lasts 15 minutes and a refresh token that lasts 30 days. The server stores the refresh token's hash.
- `/auth/refresh` issues a new access JWT and extends the same refresh token to 30 days from now. Signing out deletes it.
- Both are sent as `httpOnly`, `Secure`, `SameSite=Lax` cookies.
- CSRF: double submit. A random token in the `blogrss_csrf` cookie, which scripts can read, must be repeated in an `X-CSRF-Token` header on every POST, PUT, PATCH and DELETE except login, register and refresh. Otherwise the API answers 403 with `"code": "csrf"`, the only 403 on which the web app renews the session. The token is compared in constant time.
- The web app ends a session only when `/auth/refresh` answers 401. A refresh that can't reach the API, or fails on its side, shows an error with a retry. A visitor with no CSRF cookie has no session to renew and goes straight to login. Signing out while the API is unreachable still deletes the session cookies on that device.
- API keys are removed.
- Deferred: OAuth, email verification and password reset. The schema leaves room for them.

## Frontend

- Next.js App Router, Tailwind 4, TanStack Query, Zustand, Motion and React Compiler.
- The design follows `docs/design/DESIGN-DIRECTIONS.md`, with these changes:
  - **More colour:** a colour per feed (assigned automatically from a stable hash, user-changeable), selectable themes and a tinted brand base. Spacing and type are unchanged.
  - **Rendering rules:** the shell lives in a persistent layout and never re-renders on navigation. Server Components by default, client leaves kept small, fine-grained selectors, and react-scan in development.
- Follows the system colour scheme, with a manual toggle. Reader settings for text size, line width and article font; a serif is allowed only in the article body.
- The signature is the **river**: new posts arrive live, each in its feed's colour.
- WCAG 2.2 AA.
- Additions made while building, kept on purpose:
  - A setting to turn off single-letter keyboard shortcuts (WCAG 2.1.4, Character Key Shortcuts).
  - The preferences cookie is sent back by the server on each page load, because Safari keeps a cookie set by a script for only 7 days.
  - The reading settings show a preview of the article text.

## Development and hosting

- Development: Postgres 17 in Docker (`docker-compose.yml`); Go runs natively. `.env.example` files are committed; `.env` never is.
- Production: AWS, one `t3.small` running Docker Compose with nginx, web and api, and Neon Postgres in the same region. The full guide, from a fresh AWS account to a live site, is [docs/deploy.md](deploy.md).
  - One origin: nginx sends `/api/*` to Go and everything else to Next. nginx appends `X-Forwarded-For`, and the compose network's subnet is in `TRUSTED_PROXIES`, so the API sees the real client IP.
  - HTTPS via Let's Encrypt (certbot on the host, webroot through nginx).
  - GitHub Actions runs CI, builds images, pushes them to ECR through GitHub OIDC and deploys through SSM Run Command. Secrets live in a root-only `.env` on the server.
