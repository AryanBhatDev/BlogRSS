# BlogRSS

A reader for the blogs you follow. Subscribe to any RSS, Atom or JSON feed, sort feeds into folders, and watch new posts arrive live. Running at [rss.littlelift.tech](https://rss.littlelift.tech).

[![BlogRSS](docs/images/blogrss.webp)](https://rss.littlelift.tech)

## What it does

- Finds the feed from a blog's address, and imports and exports OPML
- Unread, saved and folder views, with full-text search and keyboard shortcuts
- Loads the full article when a feed only sends an excerpt

## How it's built

```
apps/api            Go API and feed fetcher: chi, sqlc, goose, PostgreSQL
apps/web            Next.js reader: Tailwind CSS, TanStack Query, Zustand, Motion
packages/api-types  TypeScript types generated from the Go API with tygo
deploy              Docker Compose, nginx and AWS setup
```

## Key decisions

- **One fetch per feed.** Feeds are shared rows, so a feed is fetched once however many people follow it.
- **Adaptive schedule.** Each feed is checked every 15 minutes to 24 hours, based on how often it posts. Conditional requests (ETag, Last-Modified) skip unchanged feeds, and failing feeds back off.
- **Types from the source.** SQL generates Go through sqlc, and Go generates TypeScript through tygo.
- **Short sessions.** 15-minute JWTs, refresh tokens stored only as hashes, and CSRF tokens on writes.
- **No stored cloud keys.** GitHub Actions signs in to AWS through OIDC and deploys through SSM.

The reasoning is in [docs/plan.md](docs/plan.md) and the [decision records](docs/adr). Not built yet: OAuth, email verification and password reset.

## Development

You need Node.js 24, pnpm 10, Go, Docker and [goose](https://github.com/pressly/goose) for migrations.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # then set JWT_SECRET
pnpm db:up
pnpm db:migrate
pnpm dev                                 # http://localhost:3100
```

Checks:

```bash
pnpm lint
pnpm check-types
pnpm test    # needs the database from pnpm db:up
pnpm e2e     # Playwright
```

To host it yourself, follow [docs/deploy.md](docs/deploy.md).

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
