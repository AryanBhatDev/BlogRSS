# Contributing to BlogRSS

Thanks for helping. For anything larger than a small fix, please open an issue first so we can agree on the approach.

1. Set the project up as described in the [README](README.md#development).
2. Make your change on a branch, with a test when behaviour changes.
3. Run `pnpm lint`, `pnpm check-types` and `pnpm test`. Run `pnpm e2e` when you change a screen.
4. Open a pull request against `master`.

After changing SQL queries, run sqlc in `apps/api`. After changing the API's types, run `pnpm types:generate`. Commit the generated files.

If you change a decision in [docs/plan.md](docs/plan.md), update that file in the same pull request.

Contributions are released under the [MIT licence](LICENSE).
